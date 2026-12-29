import { Compass, ArrowLeft, Calculator } from "lucide-react";
import { BrandLogo } from "./shared/BrandLogo";

export function NotFoundChannel() {
  const handleGoToValueList = () => {
    window.document.dispatchEvent(
      new CustomEvent("navigate", { detail: "value-list" })
    );
  };

  const handleOpenCalculator = () => {
    window.dispatchEvent(new Event("open-analyzer"));
  };

  return (
    <div className="relative flex-1 flex flex-col items-center justify-center p-6 text-center select-none bg-canvas-dots overflow-hidden min-h-[420px]">
      <BrandLogo className="pointer-events-none select-none absolute -right-12 -bottom-12 w-72 h-72 text-foreground/[0.035] -rotate-[14deg]" />

      <div className="relative isolate w-full max-w-lg md:-rotate-[0.6deg]">
        <div
          aria-hidden="true"
          className="hidden sm:block absolute inset-0 translate-x-[6px] translate-y-[6px] border border-foreground/30 bg-foreground/10 p-slash-bg -z-10 pointer-events-none"
        />

        <div className="relative border-2 border-foreground bg-card p-cut-sm p-halftone px-6 py-10 overflow-hidden flex flex-col items-center">
          <span
            aria-hidden="true"
            className="p-ghost-num pointer-events-none select-none font-black italic text-[110px] leading-none absolute -top-6 right-4 opacity-50"
          >
            404
          </span>

          <div className="relative z-10 flex flex-col items-center">
            <span className="p-skew bg-[#dc2626] text-white px-2.5 py-0.5 font-mono text-[10px] font-black uppercase tracking-[0.18em] mb-4">
              <span className="p-unskew block">ERROR 404</span>
            </span>

            <div className="p-skew w-12 h-12 bg-foreground text-background border border-foreground flex items-center justify-center mb-4 p-hard-shadow-sm">
              <Compass className="w-6 h-6 p-unskew" />
            </div>

            <h1 className="text-2xl sm:text-3xl font-black italic uppercase tracking-tight text-foreground mb-2">
              Page Not Found
            </h1>

            <p className="text-[13px] text-muted-foreground max-w-sm mb-7 leading-relaxed">
              The route you tried to reach does not exist or has moved. Jump
              back to the Value List or open the Trade Analyzer.
            </p>

            <div className="flex flex-wrap items-center justify-center gap-2.5">
              <button
                type="button"
                onClick={handleGoToValueList}
                className="p-skew p-hard-press p-hard-shadow-sm px-4 h-9 bg-foreground text-background border border-foreground text-xs font-black italic uppercase tracking-wider cursor-pointer"
              >
                <span className="p-unskew inline-flex items-center gap-1.5">
                  <ArrowLeft className="w-3.5 h-3.5" />
                  <span>Value List</span>
                </span>
              </button>

              <button
                type="button"
                onClick={handleOpenCalculator}
                className="p-skew p-hard-press px-4 h-9 bg-background hover:bg-muted text-foreground border border-border-strong hover:border-foreground text-xs font-black italic uppercase tracking-wider cursor-pointer"
              >
                <span className="p-unskew inline-flex items-center gap-1.5">
                  <Calculator className="w-3.5 h-3.5" />
                  <span>Trade Analyzer</span>
                </span>
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
