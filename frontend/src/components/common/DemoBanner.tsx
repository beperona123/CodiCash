import { useState } from "react";
import { RotateCcw, Sparkles } from "lucide-react";
import { toast } from "react-toastify";
import api from "../../api/axios-client";
import { useDemoStatus } from "../../hooks/useDemoStatus";

export const DemoBanner = () => {
  const { demoMode, resetIntervalHours } = useDemoStatus();
  const [isResetting, setIsResetting] = useState(false);

  if (!demoMode) return null;

  const handleResetDemo = async () => {
    if (isResetting) return;
    setIsResetting(true);
    try {
      await api.post("/demo/reset");
      toast.success("Dados de demonstração restaurados! Recarregando...");
      setTimeout(() => {
        window.location.reload();
      }, 600);
    } catch {
      toast.error("Não foi possível restaurar os dados agora. Tente novamente.");
      setIsResetting(false);
    }
  };

  return (
    <div className="relative z-20 w-full border-b border-amber-500/30 bg-amber-950/70 px-4 py-2 text-xs sm:text-sm text-amber-100 backdrop-blur-md">
      <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <Sparkles size={16} className="shrink-0 text-amber-400" />
          <span>
            <strong>Modo Demonstração (Portfólio):</strong> você pode testar vendas, despesas e
            gráficos livremente. Os dados fictícios são restaurados automaticamente a cada{" "}
            {resetIntervalHours ?? 6}h.
          </span>
        </div>

        <button
          type="button"
          onClick={handleResetDemo}
          disabled={isResetting}
          className="inline-flex cursor-pointer items-center gap-1.5 rounded-md border border-amber-400/40 bg-amber-500/20 px-3 py-1 text-xs font-semibold text-amber-100 transition hover:bg-amber-500/30 disabled:cursor-not-allowed disabled:opacity-60"
        >
          <RotateCcw size={14} className={isResetting ? "animate-spin" : ""} />
          {isResetting ? "Restaurando..." : "Restaurar dados"}
        </button>
      </div>
    </div>
  );
};
