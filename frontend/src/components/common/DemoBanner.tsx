import { useEffect, useRef } from "react";
import { useDemoStatus } from "../../hooks/useDemoStatus";

export const DemoBanner = () => {
  const { demoMode } = useDemoStatus();
  const bannerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const banner = bannerRef.current;
    if (!banner) return;

    const root = document.documentElement;
    const syncHeight = () => root.style.setProperty("--demo-banner-height", `${banner.offsetHeight}px`);
    syncHeight();

    // a faixa quebra em duas linhas no mobile, então a altura é medida em vez de fixa
    const observer = new ResizeObserver(syncHeight);
    observer.observe(banner);
    return () => {
      observer.disconnect();
      root.style.removeProperty("--demo-banner-height");
    };
  }, [demoMode]);

  if (!demoMode) return null;

  return (
    <div
      ref={bannerRef}
      className="relative z-20 w-full border-b border-gray-800 bg-gray-950/95 px-4 py-2.5 text-xs text-gray-300 sm:text-sm"
    >
      <div className="mx-auto flex max-w-7xl items-center gap-2">
        <span className="inline-flex shrink-0 items-center rounded border border-[#da974e]/35 bg-[#da974e]/10 px-2 py-0.5 text-[11px] font-semibold tracking-wide text-[#da974e] uppercase">
          Demo
        </span>
        <span>Ambiente de demonstração com dados fictícios.</span>
      </div>
    </div>
  );
};
