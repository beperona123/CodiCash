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
        for rel in source.get("skills", []):
            name = validate_skill_name(Path(rel).name)
            if name in result:
                raise ValueError(f"Skill externa declarada duas vezes em skills.json: {name}")
            result[name] = (source, rel)
    return result


def own_skills(repo_root: Path, external: set[str]) -> list[str]:
    skills_root = repo_root / SKILLS_DIR
    if not skills_root.is_dir():
        return []
    return sorted(
        validate_skill_name(entry.name)
        for entry in skills_root.iterdir()
        if entry.is_dir()
        and not entry.is_symlink()
        and entry.name not in external
        and (entry / "SKILL.md").is_file()
    )


def tracked_skill_names(repo_root: Path) -> set[str]:
    """Skills com arquivos versionados no Git (para impedir que uma externa sobrescreva uma propria)."""
    try:
        out = subprocess.run(
            ["git", "ls-files", "--", SKILLS_DIR.as_posix()],
            cwd=repo_root, check=True, text=True, stdout=subprocess.PIPE, stderr=subprocess.DEVNULL,
        ).stdout
    except (OSError, subprocess.CalledProcessError):
        return set()
    names = set()
    for line in out.splitlines():
        parts = Path(line).parts
        if len(parts) > 3:
            names.add(parts[2])
    return names


def expected_gitignore(external: set[str]) -> str:
    return GITIGNORE_HEADER + "".join(f"/{name}/\n" for name in sorted(external))


def clone_source(source: dict, dest: Path) -> None:
    ref = source.get("ref", "main")
    cmd = ["git", "clone", "--quiet", "--depth", "1", "--branch", ref, source["repo"], str(dest)]
    subprocess.run(cmd, check=True)


def copy_skill(src: Path, dest: Path) -> None:
    remove_tree(dest)
    shutil.copytree(src, dest, symlinks=False, ignore=shutil.ignore_patterns(".git", "__pycache__"))


def check_mode(repo_root: Path, sources: list[dict]) -> int:
    external = external_skills(sources)
    problems: list[str] = []

    collisions = sorted(set(external) & tracked_skill_names(repo_root))
    for name in collisions:
        problems.append(
            f"CONFLITO: '{name}' e skill propria versionada e tambem externa no skills.json; renomeie uma delas"
        )

    gitignore = repo_root / SKILLS_DIR / ".gitignore"
    current = gitignore.read_text(encoding="utf-8") if gitignore.is_file() else ""
    if current.replace("\r\n", "\n") != expected_gitignore(set(external)):
        problems.append(f"DESATUALIZADO: {gitignore} nao lista exatamente as skills externas")

    names = own_skills(repo_root, set(external)) + sorted(external)
    for target in (SKILLS_DIR, CLAUDE_DIR):
        for name in names:
            skill_file = repo_root / target / name / "SKILL.md"
            if not skill_file.is_file():
                problems.append(f"FALTANDO: {target.as_posix()}/{name}/SKILL.md")
            elif name in external and external[name][0].get("invocation") == "manual":
                if not has_manual_flag(skill_file):
                    problems.append(f"SEM FLAG MANUAL ({MANUAL_FLAG}): {target.as_posix()}/{name}/SKILL.md")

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
    collisions = sorted(set(external) & tracked_skill_names(repo_root))
    if collisions:
        print(
            "ERRO: skills proprias versionadas com o mesmo nome de skills externas: "
            + ", ".join(collisions),
            file=sys.stderr,
        )
        return 1

    skills_root = repo_root / SKILLS_DIR
    skills_root.mkdir(parents=True, exist_ok=True)

    # Externas que sairam do skills.json: remove as pastas baixadas antes (listadas no .gitignore anterior).
    gitignore = skills_root / ".gitignore"
    if gitignore.is_file():
        previous = re.findall(r"^/([A-Za-z0-9._-]+)/$", gitignore.read_text(encoding="utf-8"), re.M)
        for name in set(previous) - set(external):
            remove_tree(skills_root / validate_skill_name(name))
            remove_tree(repo_root / CLAUDE_DIR / name)

    tmp_dir = Path(tempfile.mkdtemp(prefix="skills-sync-"))
    try:
        cloned: dict[str, Path] = {}
        for name, (source, rel) in sorted(external.items()):
            source_name = validate_skill_name(source["name"])
            if source_name not in cloned:
                cloned[source_name] = safe_resolve_under(tmp_dir, source_name)
                clone_source(source, cloned[source_name])
            src = safe_resolve_under(cloned[source_name], rel)
            if not (src / "SKILL.md").is_file():
                raise FileNotFoundError(f"SKILL.md nao encontrado em '{rel}' da fonte '{source_name}'")
            dest = skills_root / name
            copy_skill(src, dest)
            if source.get("invocation") == "manual":
                mark_manual(dest / "SKILL.md")
    finally:
        remove_tree(tmp_dir)

    gitignore.write_text(
        expected_gitignore(set(external)), encoding="utf-8", newline="\n"
    )

    names = own_skills(repo_root, set(external)) + sorted(external)
    claude_root = repo_root / CLAUDE_DIR
    claude_root.mkdir(parents=True, exist_ok=True)
    for name in names:
        copy_skill(skills_root / name, claude_root / name)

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
    return check_mode(repo_root, sources) if args.check else sync_mode(repo_root, sources)


if __name__ == "__main__":
    raise SystemExit(main())
