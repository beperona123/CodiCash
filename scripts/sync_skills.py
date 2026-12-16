#!/usr/bin/env python3
"""
Sincronizador declarativo de skills entre agentes (Claude Code, Antigravity e Codex).

Le `skills.json` na raiz do repositorio + skills proprias do projeto em `.agents/skills/`
e garante que todas estejam disponiveis nos diretorios locais dos agentes sem commitar
skills de terceiros no Git.

Modos:
  python scripts/sync_skills.py                 Instala/sincroniza todas as skills declaradas
  python scripts/sync_skills.py --check         Verifica se alguma skill obrigatoria esta faltando
  python scripts/sync_skills.py --cache-only D  Faz clone shallow das fontes em D (Docker build)
  python scripts/sync_skills.py --from-cache D  Instala a partir do cache D (entrypoint offline)
"""

from __future__ import annotations

import argparse
import json
import os
import re
import shutil
import stat
import subprocess
import sys
import tempfile
from pathlib import Path

MANUAL_FLAG = "disable-model-invocation: true"
VALID_SKILL_NAME = re.compile(r"^[A-Za-z0-9._-]+$")

DEFAULT_TARGET_RELPATHS = (
    (".claude", "skills"),
    (".gemini", "config", "skills"),
    (".gemini", "antigravity", "skills"),
    (".codex", "skills"),
    (".agents", "skills"),
)


def handle_remove_readonly(func, path, _exc_info) -> None:
    os.chmod(path, stat.S_IWRITE)
    func(path)


def remove_tree(path: Path) -> None:
    if not path.exists() and not path.is_symlink():
        return
    if path.is_symlink() or path.is_file():
        path.unlink()
        return
    if sys.version_info >= (3, 12):
        shutil.rmtree(path, onexc=handle_remove_readonly)
    else:
        shutil.rmtree(path, onerror=handle_remove_readonly)


def get_global_targets(home: Path) -> list[Path]:
    return [home.joinpath(*parts) for parts in DEFAULT_TARGET_RELPATHS]


def find_repo_root(start: Path) -> Path:
    cur = start.resolve()
    for candidate in (cur, *cur.parents):
        if (candidate / "skills.json").is_file() or (candidate / ".git").exists():
            return candidate
    return cur


def validate_skill_name(name: str) -> str:
    if not name or name in (".", "..") or not VALID_SKILL_NAME.fullmatch(name):
        raise ValueError(f"Nome de skill invalido ou inseguro: {name!r}")
    return name


def safe_resolve_under(base_dir: Path, rel: str) -> Path:
    base_resolved = base_dir.resolve()
    candidate = (base_resolved / rel).resolve()
    if not candidate.is_relative_to(base_resolved):
        raise ValueError(f"Caminho fora da raiz permitida: {rel!r}")
    return candidate


def has_manual_flag(skill_file: Path) -> bool:
    text = skill_file.read_text(encoding="utf-8")
    match = re.match(r"^---\r?\n([\s\S]*?)\r?\n---", text)
    if not match:
        return False
    return bool(re.search(r"^disable-model-invocation:\s*true\s*$", match.group(1), re.M))


def mark_manual(skill_file: Path) -> None:
    if has_manual_flag(skill_file):
        return
    text = skill_file.read_text(encoding="utf-8")
    if not re.match(r"^---\r?\n", text):
        raise ValueError(f"Nao foi possivel marcar {skill_file} como manual: frontmatter ausente")
    updated = re.sub(r"^---\r?\n", f"---\n{MANUAL_FLAG}\n", text, count=1)
    skill_file.write_text(updated, encoding="utf-8", newline="\n")


def list_custom_repo_skills(repo_root: Path) -> list[Path]:
    custom_root = repo_root / ".agents" / "skills"
    if not custom_root.is_dir():
        return []
    result: list[Path] = []
    for entry in sorted(custom_root.iterdir(), key=lambda p: p.name):
        if entry.is_dir() and not entry.is_symlink() and (entry / "SKILL.md").is_file():
            validate_skill_name(entry.name)
            result.append(entry)
    return result


def resolve_declared_skill_dirs(src_dir: Path, source: dict) -> list[Path]:
    resolved: list[Path] = []

    if "skills" in source:
        for rel in source["skills"]:
            candidate = safe_resolve_under(src_dir, rel)
            if not (candidate / "SKILL.md").is_file():
                raise FileNotFoundError(
                    f"SKILL.md nao encontrado em '{rel}' da fonte '{source['name']}'"
                )
            resolved.append(candidate)
        return resolved

    if "paths" in source:
        for rel in source["paths"]:
            base = safe_resolve_under(src_dir, rel)
            if (base / "SKILL.md").is_file():
                resolved.append(base)
                continue
            if base.is_dir():
                for child in sorted(base.iterdir(), key=lambda p: p.name):
                    if child.is_dir() and (child / "SKILL.md").is_file():
                        resolved.append(child)
        return resolved

    if "manifest" in source:
        manifest_file = safe_resolve_under(src_dir, source["manifest"])
        data = json.loads(manifest_file.read_text(encoding="utf-8"))
        raw_skills = data.get("skills", [])
        if isinstance(raw_skills, str):
            raw_skills = [raw_skills]
        for rel in raw_skills:
            base = safe_resolve_under(src_dir, rel)
            if (base / "SKILL.md").is_file():
                resolved.append(base)
            elif base.is_dir():
                for child in sorted(base.iterdir(), key=lambda p: p.name):
                    if child.is_dir() and (child / "SKILL.md").is_file():
                        resolved.append(child)
        return resolved

    if (src_dir / "SKILL.md").is_file():
        return [src_dir]

    skills_sub = src_dir / "skills"
    if skills_sub.is_dir():
        for child in sorted(skills_sub.iterdir(), key=lambda p: p.name):
            if child.is_dir() and (child / "SKILL.md").is_file():
                resolved.append(child)
    return resolved


def clone_source(source: dict, dest: Path, quiet: bool = False) -> None:
    remove_tree(dest)
    ref = source.get("ref", "main")
    cmd = ["git", "clone", "--depth", "1", "--branch", ref, source["repo"], str(dest)]
    subprocess.run(
        cmd,
        check=True,
        stdout=subprocess.PIPE if quiet else None,
        stderr=subprocess.PIPE if quiet else None,
    )


def check_mode(
    repo_root: Path,
    sources: list[dict],
    required_global: list[str],
    optional_global: list[str],
    targets: list[Path],
    cache_dir: Path | None,
) -> int:
    expected: dict[str, bool] = {}  # skill_name -> must_be_manual

    for name in required_global:
        expected[validate_skill_name(name)] = False

    for custom_dir in list_custom_repo_skills(repo_root):
        expected[validate_skill_name(custom_dir.name)] = False

    tmp_dir: Path | None = None
    try:
        for source in sources:
            manual = source.get("invocation") == "manual"
            explicit_skills = source.get("skills")
            if explicit_skills and all(s != "." for s in explicit_skills):
                for rel in explicit_skills:
                    expected[validate_skill_name(Path(rel).name)] = manual
                continue

            cached = cache_dir / source["name"] if cache_dir else None
            if cached and cached.is_dir():
                src_dir = cached
            else:
                if tmp_dir is None:
                    tmp_dir = Path(tempfile.mkdtemp(prefix="skills-check-"))
                src_dir = safe_resolve_under(tmp_dir, source["name"])
                clone_source(source, src_dir, quiet=True)

            for sdir in resolve_declared_skill_dirs(src_dir, source):
                expected[validate_skill_name(sdir.name)] = manual
    finally:
        if tmp_dir:
            remove_tree(tmp_dir)

    missing = 0
    for target in targets:
        for name, must_be_manual in sorted(expected.items()):
            skill_file = target / name / "SKILL.md"
            if not skill_file.is_file():
                print(f"FALTANDO: {skill_file}", file=sys.stderr)
                missing += 1
            elif must_be_manual and not has_manual_flag(skill_file):
                print(f"SEM FLAG MANUAL ({MANUAL_FLAG}): {skill_file}", file=sys.stderr)
                missing += 1

    # Skills globais opcionais: se presentes em algum agente local, avisa caso faltem nos demais.
    for opt_name in optional_global:
        validate_skill_name(opt_name)
        present_somewhere = any((t / opt_name / "SKILL.md").is_file() for t in targets)
        if present_somewhere:
            for target in targets:
                if not (target / opt_name / "SKILL.md").is_file():
                    print(
                        f"AVISO (opcional nao sincronizada): {target / opt_name / 'SKILL.md'}",
                        file=sys.stderr,
                    )

    if missing > 0:
        print(
            f"Falha na verificacao de skills: {missing} problema(s). "
            "Rode: python scripts/sync_skills.py",
            file=sys.stderr,
        )
        return 1

    print(
        f"OK: {len(expected)} skill(s) obrigatoria(s) verificada(s) em "
        f"{len(targets)} diretorio(s) de agentes."
    )
    return 0


def sync_mode(
    repo_root: Path,
    sources: list[dict],
    required_global: list[str],
    optional_global: list[str],
    targets: list[Path],
    cache_only: Path | None,
    from_cache: Path | None,
) -> int:
    tmp_dir: Path | None = None
    if cache_only:
        effective_cache = cache_only
    elif from_cache:
        effective_cache = from_cache
    else:
        tmp_dir = Path(tempfile.mkdtemp(prefix="skills-sync-"))
        effective_cache = tmp_dir

    try:
        if from_cache is None and sources:
            effective_cache.mkdir(parents=True, exist_ok=True)
            for source in sources:
                dest = safe_resolve_under(effective_cache, source["name"])
                clone_source(source, dest, quiet=False)
                if cache_only:
                    remove_tree(dest / ".git")

        if cache_only:
            print(f"Cache atualizado com {len(sources)} fonte(s) em {effective_cache}")
            return 0

        to_install: list[tuple[str, Path, bool]] = []
        for source in sources:
            src_dir = safe_resolve_under(effective_cache, source["name"])
            if not src_dir.is_dir():
                raise FileNotFoundError(f"Fonte em cache ausente: {src_dir}")
            manual = source.get("invocation") == "manual"
            for sdir in resolve_declared_skill_dirs(src_dir, source):
                to_install.append((validate_skill_name(sdir.name), sdir, manual))

        for custom_dir in list_custom_repo_skills(repo_root):
            to_install.append((validate_skill_name(custom_dir.name), custom_dir, False))

        missing_required: list[str] = []
        for gname in required_global:
            validate_skill_name(gname)
            if any(name == gname for name, _, _ in to_install):
                continue
            found_src = next(
                (t / gname for t in targets if (t / gname / "SKILL.md").is_file()),
                None,
            )
            if found_src:
                to_install.append((gname, found_src, False))
            else:
                missing_required.append(gname)

        for opt_name in optional_global:
            validate_skill_name(opt_name)
            if any(name == opt_name for name, _, _ in to_install):
                continue
            found_src = next(
                (t / opt_name for t in targets if (t / opt_name / "SKILL.md").is_file()),
                None,
            )
            if found_src:
                to_install.append((opt_name, found_src, False))
            else:
                print(
                    f"AVISO: skill global opcional '{opt_name}' nao encontrada localmente (pulada).",
                    file=sys.stderr,
                )

        if missing_required:
            print(
                "ERRO: skills obrigatorias em requiredGlobal nao encontradas localmente: "
                + ", ".join(missing_required),
                file=sys.stderr,
            )
            return 1

        for target in targets:
            target.mkdir(parents=True, exist_ok=True)

        installed = 0
        manual_count = 0
        for name, src_dir, manual in to_install:
            validate_skill_name(name)
            if not (src_dir / "SKILL.md").is_file():
                raise FileNotFoundError(f"SKILL.md esperado em {src_dir}")
            for target in targets:
                target_resolved = target.resolve()
                dest_dir = (target_resolved / name).resolve()
                if dest_dir.parent != target_resolved:
                    raise ValueError(f"Destino inseguro fora de {target_resolved}: {dest_dir}")
                if src_dir.resolve() == dest_dir:
                    if manual:
                        mark_manual(dest_dir / "SKILL.md")
                    continue
                remove_tree(dest_dir)
                shutil.copytree(src_dir, dest_dir, symlinks=False)
                if manual:
                    mark_manual(dest_dir / "SKILL.md")
            installed += 1
            if manual:
                manual_count += 1

        print(
            f"Sincronizadas {installed} skill(s) ({manual_count} manual-only) "
            f"para {len(targets)} diretorio(s) de agentes."
        )
        return 0
    finally:
        if tmp_dir:
            remove_tree(tmp_dir)


def main() -> int:
    parser = argparse.ArgumentParser(
        description="Sincroniza skills declaradas em skills.json e .agents/skills/ entre agentes."
    )
    parser.add_argument(
        "--check",
        action="store_true",
        help="Verifica se todas as skills obrigatorias existem nos diretorios dos agentes.",
    )
    parser.add_argument(
        "--cache-only",
        type=Path,
        default=None,
        help="Faz clone shallow das fontes de skills.json neste diretorio (para Docker).",
    )
    parser.add_argument(
        "--from-cache",
        type=Path,
        default=None,
        help="Instala a partir de um diretorio de cache ja populado.",
    )
    parser.add_argument(
        "--repo",
        type=Path,
        default=None,
        help="Caminho da raiz do repositorio (padrao: auto-detecta a partir do script ou CWD).",
    )
    args = parser.parse_args()

    if args.cache_only and args.from_cache:
        print("ERRO: --cache-only e --from-cache sao mutuamente exclusivos.", file=sys.stderr)
        return 2

    repo_root = args.repo.resolve() if args.repo else find_repo_root(Path(__file__).parent)
    manifest_path = repo_root / "skills.json"
    if not manifest_path.is_file():
        print(f"ERRO: manifesto skills.json nao encontrado em {manifest_path}", file=sys.stderr)
        return 1

    config = json.loads(manifest_path.read_text(encoding="utf-8"))
    sources = config.get("sources", [])
    required_global = config.get("requiredGlobal", [])
    optional_global = config.get("optionalGlobal", [])
    targets = get_global_targets(Path.home())

    default_cache = Path("/opt/skills-cache")
    check_cache = args.from_cache or (default_cache if default_cache.is_dir() else None)

    if args.check:
        return check_mode(
            repo_root, sources, required_global, optional_global, targets, check_cache
        )
    return sync_mode(
        repo_root,
        sources,
        required_global,
        optional_global,
        targets,
        args.cache_only,
        args.from_cache,
    )


if __name__ == "__main__":
    raise SystemExit(main())
