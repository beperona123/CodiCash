#!/usr/bin/env python3
"""
Sincronizador de skills de agentes no nivel do projeto (Claude Code, Codex e Antigravity).

Nunca escreve nos diretorios globais do usuario (~/.claude, ~/.codex, ~/.gemini, ~/.agents):
tudo fica dentro do repositorio.

- Skills proprias do projeto: versionadas em `.agents/skills/<nome>/SKILL.md`.
- Skills externas: declaradas em `sources` do `skills.json` (repositorio + caminho), baixadas
  por clone raso para `.agents/skills/<nome>/` e ignoradas pelo Git via `.agents/skills/.gitignore`
  (gerado por este script).
- `.agents/skills/` e lido por Codex e Antigravity; o Claude Code le `.claude/skills/`, que recebe
  uma copia de todas as skills (diretorio ignorado pelo Git).
- Cada pasta gerenciada pelo sync recebe o marcador `.synced-from.json`. O sync so sobrescreve ou
  remove pastas com esse marcador: skills proprias (sem marcador), versionadas ou nao, nunca sao tocadas.

Modos:
  python scripts/sync_skills.py          Baixa as externas e espelha tudo para os agentes
  python scripts/sync_skills.py --check  Confere se o projeto esta sincronizado (sem rede)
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
SKILLS_DIR = Path(".agents") / "skills"
CLAUDE_DIR = Path(".claude") / "skills"
MARKER = ".synced-from.json"  # gravado em cada pasta que o sync gerencia; pastas sem ele nunca sao tocadas
GITIGNORE_HEADER = (
    "# Gerado por scripts/sync_skills.py: skills externas declaradas em skills.json.\n"
    "# Elas sao baixadas no sync e nao entram no Git.\n"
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


def find_repo_root(start: Path) -> Path:
    cur = start.resolve()
    for candidate in (cur, *cur.parents):
        if (candidate / "skills.json").is_file():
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


def external_skills(sources: list[dict]) -> dict[str, tuple[dict, str]]:
    """Nome da skill externa -> (fonte, caminho dentro do repositorio da fonte)."""
    result: dict[str, tuple[dict, str]] = {}
    for source in sources:
        validate_skill_name(source["name"])
        for rel in source.get("skills", []):
            name = validate_skill_name(Path(rel).name)
            if name in result:
                raise ValueError(f"Skill externa declarada duas vezes em skills.json: {name}")
            result[name] = (source, rel)
    return result


def project_dirs(repo_root: Path) -> tuple[Path, Path]:
    """Destinos dentro do repositorio; recusa links que levem para fora (ex.: .claude -> ~/.claude)."""
    root = repo_root.resolve()
    dirs = []
    for rel in (SKILLS_DIR, CLAUDE_DIR):
        path = repo_root / rel
        for part in (repo_root / rel.parts[0], path):
            if part.is_symlink() or (part.exists() and part.resolve() != root / part.relative_to(repo_root)):
                raise ValueError(f"{part} e link ou ponto de juncao; o sync so escreve dentro do repositorio")
        dirs.append(root / rel)
    return dirs[0], dirs[1]


def is_managed(skill_dir: Path) -> bool:
    return (
        skill_dir.is_dir()
        and not skill_dir.is_symlink()
        and skill_dir.resolve() == skill_dir.parent.resolve() / skill_dir.name  # nao e juncao
        and (skill_dir / MARKER).is_file()
    )


def skill_dirs(root: Path) -> list[Path]:
    if not root.is_dir():
        return []
    return sorted(
        (e for e in root.iterdir() if e.is_dir() and VALID_SKILL_NAME.fullmatch(e.name)),
        key=lambda e: e.name,
    )


def own_skills(skills_root: Path, external: set[str]) -> list[str]:
    return [
        e.name
        for e in skill_dirs(skills_root)
        if not e.is_symlink() and not is_managed(e) and e.name not in external and (e / "SKILL.md").is_file()
    ]


def conflicts(skills_root: Path, claude_root: Path, external: set[str], names: list[str]) -> list[str]:
    """Pastas que o sync precisaria sobrescrever mas nao sao dele (sem marcador)."""
    found = []
    for name in sorted(external):
        dest = skills_root / name
        if (dest.exists() or dest.is_symlink()) and not is_managed(dest):
            found.append(f"CONFLITO: .agents/skills/{name} e skill propria e tambem externa no skills.json; renomeie uma delas")
    for name in names:
        dest = claude_root / name
        if (dest.exists() or dest.is_symlink()) and not is_managed(dest):
            found.append(f"CONFLITO: .claude/skills/{name} existe e nao foi criada pelo sync; mova ou apague essa pasta")
    return found


def expected_gitignore(external: set[str]) -> str:
    return GITIGNORE_HEADER + "".join(f"/{name}/\n" for name in sorted(external))


def clone_source(source: dict, dest: Path) -> None:
    ref = source.get("ref", "main")
    cmd = ["git", "clone", "--quiet", "--depth", "1", "--branch", ref, source["repo"], str(dest)]
    try:
        subprocess.run(cmd, check=True)
    except (OSError, subprocess.CalledProcessError) as exc:
        raise RuntimeError(f"Falha ao baixar a fonte '{source['name']}' ({source['repo']}@{ref}): {exc}") from exc


def install(src: Path, dest: Path, origin: dict) -> None:
    """Copia uma skill para uma pasta gerenciada (so chamada quando dest nao existe ou tem marcador)."""
    remove_tree(dest)
    shutil.copytree(src, dest, symlinks=False, ignore=shutil.ignore_patterns(".git", "__pycache__", MARKER))
    (dest / MARKER).write_text(json.dumps(origin, ensure_ascii=False) + "\n", encoding="utf-8", newline="\n")


def check_mode(repo_root: Path, sources: list[dict]) -> int:
    external = external_skills(sources)
    skills_root, claude_root = project_dirs(repo_root)
    names = own_skills(skills_root, set(external)) + sorted(external)
    problems = conflicts(skills_root, claude_root, set(external), names)

    gitignore = skills_root / ".gitignore"
    current = gitignore.read_text(encoding="utf-8") if gitignore.is_file() else ""
    if current.replace("\r\n", "\n") != expected_gitignore(set(external)):
        problems.append("DESATUALIZADO: .agents/skills/.gitignore nao lista exatamente as skills externas")

    for root, label in ((skills_root, ".agents/skills"), (claude_root, ".claude/skills")):
        for name in names:
            skill_file = root / name / "SKILL.md"
            if not skill_file.is_file():
                problems.append(f"FALTANDO: {label}/{name}/SKILL.md")
            elif name in external and external[name][0].get("invocation") == "manual":
                if not has_manual_flag(skill_file):
                    problems.append(f"SEM FLAG MANUAL ({MANUAL_FLAG}): {label}/{name}/SKILL.md")
        for entry in skill_dirs(root):
            if is_managed(entry) and entry.name not in names:
                problems.append(f"OBSOLETA: {label}/{entry.name} nao esta mais declarada")

    if problems:
        for p in problems:
            print(p, file=sys.stderr)
        print(
            f"Falha na verificacao de skills: {len(problems)} problema(s). "
            "Rode: python scripts/sync_skills.py",
            file=sys.stderr,
        )
        return 1

    print(f"OK: {len(names)} skill(s) do projeto sincronizada(s) em .agents/skills e .claude/skills.")
    return 0


def sync_mode(repo_root: Path, sources: list[dict]) -> int:
    external = external_skills(sources)
    skills_root, claude_root = project_dirs(repo_root)
    skills_root.mkdir(parents=True, exist_ok=True)
    names = own_skills(skills_root, set(external)) + sorted(external)

    problems = conflicts(skills_root, claude_root, set(external), names)
    if problems:
        for p in problems:
            print(p, file=sys.stderr)
        print("Nada foi alterado.", file=sys.stderr)
        return 1

    tmp_dir = Path(tempfile.mkdtemp(prefix="skills-sync-"))
    try:
        # 1) Baixa tudo antes de mexer no projeto: falha de rede nao deixa sync pela metade.
        staged: dict[str, tuple[Path, dict]] = {}
        cloned: dict[str, Path] = {}
        for name, (source, rel) in sorted(external.items()):
            if source["name"] not in cloned:
                cloned[source["name"]] = safe_resolve_under(tmp_dir, source["name"])
                clone_source(source, cloned[source["name"]])
            src = safe_resolve_under(cloned[source["name"]], rel)
            if not (src / "SKILL.md").is_file():
                raise FileNotFoundError(f"SKILL.md nao encontrado em '{rel}' da fonte '{source['name']}'")
            origin = {"repo": source["repo"], "ref": source.get("ref", "main"), "path": rel}
            staged[name] = (src, origin)

        # 2) Remove so pastas gerenciadas que sairam da lista.
        for root in (skills_root, claude_root):
            for entry in skill_dirs(root):
                if is_managed(entry) and entry.name not in names:
                    remove_tree(entry)

        # 3) Instala as externas em .agents/skills e espelha tudo em .claude/skills.
        for name, (src, origin) in staged.items():
            install(src, skills_root / name, origin)
            if external[name][0].get("invocation") == "manual":
                mark_manual(skills_root / name / "SKILL.md")
    finally:
        remove_tree(tmp_dir)

    (skills_root / ".gitignore").write_text(
        expected_gitignore(set(external)), encoding="utf-8", newline="\n"
    )

    claude_root.mkdir(parents=True, exist_ok=True)
    for name in names:
        origin = {"project": f".agents/skills/{name}"}
        install(skills_root / name, claude_root / name, origin)

    print(
        f"Sincronizadas {len(names)} skill(s) no projeto "
        f"({len(external)} externa(s)) em .agents/skills e .claude/skills."
    )
    return 0


def main() -> int:
    parser = argparse.ArgumentParser(
        description="Sincroniza as skills do projeto (skills.json + .agents/skills) sem tocar nos diretorios globais."
    )
    parser.add_argument("--check", action="store_true", help="Confere a sincronizacao sem acessar a rede.")
    parser.add_argument(
        "--repo", type=Path, default=None,
        help="Raiz do repositorio (padrao: procura skills.json a partir do script).",
    )
    args = parser.parse_args()

    repo_root = args.repo.resolve() if args.repo else find_repo_root(Path(__file__).parent)
    manifest_path = repo_root / "skills.json"
    if not manifest_path.is_file():
        print(f"ERRO: manifesto skills.json nao encontrado em {manifest_path}", file=sys.stderr)
        return 1

    config = json.loads(manifest_path.read_text(encoding="utf-8"))
    sources = config.get("sources", [])
    try:
        return check_mode(repo_root, sources) if args.check else sync_mode(repo_root, sources)
    except (ValueError, RuntimeError, FileNotFoundError) as exc:
        print(f"ERRO: {exc}", file=sys.stderr)
        return 1


if __name__ == "__main__":
    raise SystemExit(main())
