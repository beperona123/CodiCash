#!/usr/bin/env node
/**
 * Gate de qualidade unificado do CodiCash (Windows, Linux e CI).
 *
 * Uso:
 *   node scripts/gate.mjs                      Gate completo (skills + check + build + testes backend)
 *   node scripts/gate.mjs check                Loop rapido (lint + typecheck + testes unitarios do frontend)
 *   node scripts/gate.mjs --only <etapas>      Re-roda etapas especificas separadas por virgula
 *   node scripts/gate.mjs --skip-backend-db    Substitui backend-test por backend-unit quando nao ha Postgres local
 *
 * Etapas disponiveis:
 *   skills, backend-lint, backend-typecheck, frontend-lint, frontend-typecheck,
 *   frontend-test, backend-build, frontend-build, backend-unit, backend-test
 *   Aliases de grupo: lint, typecheck, test, build
 */

import { spawnSync } from "node:child_process";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const repoRoot = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const npmCmd = process.platform === "win32" ? "npm.cmd" : "npm";

function resolvePython() {
  const candidates =
    process.platform === "win32"
      ? [
          { cmd: "py", prefix: ["-3"] },
          { cmd: "python3", prefix: [] },
          { cmd: "python", prefix: [] },
        ]
      : [
          { cmd: "python3", prefix: [] },
          { cmd: "python", prefix: [] },
        ];

  for (const candidate of candidates) {
    const probe = spawnSync(candidate.cmd, [...candidate.prefix, "--version"], {
      stdio: "ignore",
      shell: false,
    });
    if (!probe.error && probe.status === 0) {
      return candidate;
    }
  }
  return { cmd: process.platform === "win32" ? "python" : "python3", prefix: [] };
}

const py = resolvePython();

const BACKEND_UNIT_FILES = [
  "src/tests/config/check-db-connection.test.ts",
  "src/tests/config/database-url.test.ts",
  "src/tests/config/env.test.ts",
];

const STEPS = [
  {
    id: "skills",
    group: "skills",
    cmd: py.cmd,
    args: [...py.prefix, "scripts/sync_skills.py", "--check"],
    cwd: repoRoot,
    shell: false,
  },
  { id: "backend-lint", group: "lint", cmd: npmCmd, args: ["run", "lint"], cwd: resolve(repoRoot, "backend"), shell: process.platform === "win32" },
  { id: "backend-typecheck", group: "typecheck", cmd: npmCmd, args: ["run", "typecheck"], cwd: resolve(repoRoot, "backend"), shell: process.platform === "win32" },
  { id: "frontend-lint", group: "lint", cmd: npmCmd, args: ["run", "lint"], cwd: resolve(repoRoot, "frontend"), shell: process.platform === "win32" },
  { id: "frontend-typecheck", group: "typecheck", cmd: npmCmd, args: ["run", "typecheck"], cwd: resolve(repoRoot, "frontend"), shell: process.platform === "win32" },
  { id: "frontend-test", group: "test", cmd: npmCmd, args: ["test"], cwd: resolve(repoRoot, "frontend"), shell: process.platform === "win32" },
  { id: "backend-build", group: "build", cmd: npmCmd, args: ["run", "build"], cwd: resolve(repoRoot, "backend"), shell: process.platform === "win32" },
  { id: "frontend-build", group: "build", cmd: npmCmd, args: ["run", "build"], cwd: resolve(repoRoot, "frontend"), shell: process.platform === "win32" },
  {
    id: "backend-unit",
    group: "test",
    cmd: npmCmd,
    args: ["exec", "--", "vitest", "run", ...BACKEND_UNIT_FILES],
    cwd: resolve(repoRoot, "backend"),
    shell: process.platform === "win32",
    onlyWhenSkipDb: true,
  },
  { id: "backend-test", group: "test", cmd: npmCmd, args: ["test"], cwd: resolve(repoRoot, "backend"), shell: process.platform === "win32" },
];

const CHECK_IDS = new Set([
  "backend-lint",
  "backend-typecheck",
  "frontend-lint",
  "frontend-typecheck",
  "frontend-test",
]);

function parseArgs(argv) {
  let mode = "gate";
  let only = null;
  let skipBackendDb = false;

  for (let i = 0; i < argv.length; i++) {
    const arg = argv[i];
    if (arg === "check" || arg === "gate") {
      mode = arg;
    } else if (arg === "--only") {
      const value = argv[++i];
      if (!value) {
        console.error("ERRO: informe ao menos uma etapa apos --only");
        process.exit(2);
      }
      only = value.split(",").map((s) => s.trim()).filter(Boolean);
      if (only.length === 0) {
        console.error("ERRO: --only precisa de ao menos uma etapa valida");
        process.exit(2);
      }
    } else if (arg === "--skip-backend-db") {
      skipBackendDb = true;
    } else if (arg === "-h" || arg === "--help") {
      console.log("Uso: node scripts/gate.mjs [check|gate] [--only etapa1,etapa2] [--skip-backend-db]");
      console.log("Etapas:", STEPS.map((s) => s.id).join(", "));
      console.log("Grupos: skills, lint, typecheck, test, build");
      process.exit(0);
    } else {
      console.error(`ERRO: argumento desconhecido: ${arg}`);
      process.exit(2);
    }
  }
  return { mode, only, skipBackendDb };
}

function selectSteps({ mode, only, skipBackendDb }) {
  let selected;
  if (only) {
    const known = new Set([...STEPS.map((s) => s.id), ...STEPS.map((s) => s.group)]);
    const unknown = only.filter((t) => !known.has(t));
    if (unknown.length > 0) {
      console.error(`ERRO: etapa/grupo desconhecido: ${unknown.join(", ")}`);
      process.exit(2);
    }
    const tokens = new Set(only);
    selected = STEPS.filter((s) => {
      if (tokens.has(s.id)) return true;
      if (tokens.has(s.group)) {
        if (skipBackendDb && s.id === "backend-test") return false;
        if (!skipBackendDb && s.onlyWhenSkipDb) return false;
        return true;
      }
      return false;
    });
  } else if (mode === "check") {
    selected = STEPS.filter((s) => CHECK_IDS.has(s.id));
  } else {
    selected = STEPS.filter((s) => (skipBackendDb ? s.id !== "backend-test" : !s.onlyWhenSkipDb));
  }

  return selected;
}

const opts = parseArgs(process.argv.slice(2));
const selected = selectSteps(opts);
const results = [];

for (const step of selected) {
  const start = Date.now();
  console.log(`\n==> [${step.id}] ${step.cmd} ${step.args.join(" ")}`);
  const res = spawnSync(step.cmd, step.args, {
    cwd: step.cwd,
    stdio: "inherit",
    shell: step.shell,
  });
  const secs = ((Date.now() - start) / 1000).toFixed(1);
  const ok = !res.error && res.status === 0;
  results.push({ id: step.id, ok, secs });
  if (!ok) {
    if (res.error) {
      console.error(`ERRO ao executar ${step.cmd}: ${res.error.message}`);
    }
    console.error(`\nFALHA em [${step.id}] (${secs}s). Corrija e re-rode: node scripts/gate.mjs --only ${step.id}`);
    process.exit(res.status ?? 1);
  }
}

console.log("\n=== RESUMO DO GATE ===");
for (const r of results) {
  console.log(`PASS  ${r.id.padEnd(20)} (${r.secs}s)`);
}
if (opts.skipBackendDb) {
  console.log("SKIP  backend-integration  (--skip-backend-db: registrar na tabela do PR)");
}
