import { useState } from "react";
import { RotateCcw } from "lucide-react";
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
      toast.success("Dados de demonstração restaurados. Recarregando...");
      setTimeout(() => {
        window.location.reload();
      }, 600);
    } catch {
      toast.error("Não foi possível restaurar os dados agora. Tente novamente.");
      setIsResetting(false);
    }
  };

  return (
    <div className="relative z-20 w-full border-b border-gray-800 bg-gray-950/95 px-4 py-2 text-xs text-gray-300 sm:text-sm">
      <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-2.5">
        <div className="flex flex-wrap items-center gap-2">
          <span className="inline-flex items-center rounded border border-[#da974e]/35 bg-[#da974e]/10 px-2 py-0.5 text-[11px] font-semibold tracking-wide text-[#da974e] uppercase">
            Demo
          </span>
          <span>
            Ambiente com dados fictícios. Restauração automática a cada{" "}
            <strong className="font-medium text-gray-100">{resetIntervalHours ?? 6}h</strong>.
          </span>
        </div>

        <button
          type="button"
          onClick={handleResetDemo}
          disabled={isResetting}
          className="inline-flex cursor-pointer items-center gap-1.5 rounded-md border border-gray-700 bg-gray-900 px-3 py-1.5 text-xs font-medium text-gray-100 transition hover:border-[#da974e]/50 hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#da974e]/60 disabled:cursor-not-allowed disabled:opacity-60"
        >
          <RotateCcw size={13} className={isResetting ? "animate-spin" : ""} aria-hidden="true" />
          {isResetting ? "Restaurando..." : "Restaurar dados"}
        </button>
      </div>
    </div>
  );
};
