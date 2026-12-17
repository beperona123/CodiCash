import { readFileSync, readdirSync, statSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

const SRC = path.resolve(__dirname, "../..");

function sourceFiles(dir: string): string[] {
  return readdirSync(dir).flatMap((name) => {
    const full = path.join(dir, name);
    if (statSync(full).isDirectory()) return name === "__tests__" ? [] : sourceFiles(full);
    return /\.(ts|tsx)$/.test(name) ? [full] : [];
  });
}

const files = sourceFiles(SRC).map((file) => ({
  file: path.relative(SRC, file).replace(/\\/g, "/"),
  code: readFileSync(file, "utf-8"),
}));

describe("Toasts não bloqueiam a navegação", () => {
  it("renderiza um único ToastContainer, no AppToaster", () => {
    const withContainer = files.filter(({ code }) => /<ToastContainer\b/.test(code)).map(({ file }) => file);
    expect(withContainer).toEqual(["components/common/AppToaster.tsx"]);
  });

  it("não condiciona navegação ao fechamento do toast", () => {
    const offenders = files
      // onClose dentro das opções do próprio toast.x("msg", { ... })
      .filter(({ code }) => /toast\.\w+\(\s*[^,]+,\s*\{[^}]*onClose/.test(code))
      .map(({ file }) => file);
    expect(offenders).toEqual([]);
  });

  it("não atrasa navegação com setTimeout depois de um toast", () => {
    const offenders = files
      .filter(({ code }) => /setTimeout\(\s*\(\)\s*=>\s*\{?[^}]*?navigate\(/.test(code))
      .map(({ file }) => file);
    expect(offenders).toEqual([]);
  });

  it("não exibe toast de depuração ao carregar o painel", () => {
    const overview = files.find(({ file }) => file === "pages/OverviewPage.tsx");
    expect(overview?.code).not.toContain("Pagina Overview Carregada");
  });
});
