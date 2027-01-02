import { motion } from "framer-motion";
import {
  GiChecklist,
  GiCrossedSwords,
  GiOpenBook,
  GiFairyWand,
} from "react-icons/gi";
import { GuideType } from "../guides/AquaGuideOverlay";
import { triggerHaptic } from "../../../data/helpers";
import { BrandLogo } from "../shared/BrandLogo";
import { MOTION_SPRING } from "../../../lib/motionTokens";

import { SandboxTab } from "./SandboxTab";
import { SimulatorTab } from "./SimulatorTab";
import { TheoryTab } from "./TheoryTab";
import { DictionaryTab } from "./DictionaryTab";

const TAB_CHAOS = [
  "md:-rotate-[0.8deg]",
  "md:rotate-[0.7deg]",
  "md:-rotate-[0.5deg]",
  "md:rotate-[0.75deg]",
];

export function TutorialChannel({
  startGuide,
  completedGuides,
  activeTab,
  setActiveTab,
}: {
  startGuide: (type: GuideType, force?: boolean) => void;
  completedGuides: Record<string, boolean>;
  activeTab: "sandbox" | "simulator" | "theory" | "dictionary";
  setActiveTab: (
    tab: "sandbox" | "simulator" | "theory" | "dictionary"
  ) => void;
}) {
  const handleTabClick = (
    tab: "sandbox" | "simulator" | "theory" | "dictionary"
  ) => {
    triggerHaptic("light");
    setActiveTab(tab);
  };

  const tabs = [
    { id: "sandbox", label: "Academy Checklist", Icon: GiChecklist },
    { id: "simulator", label: "Mock Trades", Icon: GiCrossedSwords },
    { id: "theory", label: "Market Guide", Icon: GiOpenBook },
    { id: "dictionary", label: "Custom Slang", Icon: GiFairyWand },
  ] as const;

  return (
    <div className="flex-1 flex flex-col overflow-hidden h-full select-none font-sans relative bg-canvas-dots text-foreground">
      {/* Ambient BrandLogo star watermarks across Academy */}
      <BrandLogo className="pointer-events-none absolute -bottom-24 -right-20 w-[520px] h-[520px] text-foreground/[0.03] -rotate-[14deg] z-0" />
      <BrandLogo className="pointer-events-none hidden lg:block absolute top-24 -left-16 w-[250px] h-[250px] text-foreground/[0.022] rotate-[12deg] z-0" />

      <style>{`
        .custom-scrollbar::-webkit-scrollbar { width: 6px; }
        .custom-scrollbar::-webkit-scrollbar-track { background: transparent; }
        .custom-scrollbar::-webkit-scrollbar-thumb { background: var(--border-strong); border-radius: 2px; }
      `}</style>

      {/* Coordinated-Chaos Halftone Navigation Bar */}
      <div className="flex-shrink-0 px-3 sm:px-5 md:px-6 py-2.5 sm:py-3 border-b border-border-strong bg-background/95 p-halftone relative z-40 flex flex-wrap items-center justify-between gap-2.5">
        <div
          className="flex gap-2 overflow-x-auto hide-scrollbar py-1 px-1.5"
          onTouchStart={(e) => e.stopPropagation()}
          onTouchMove={(e) => e.stopPropagation()}
        >
          {tabs.map(({ id, label, Icon }, idx) => {
            const active = activeTab === id;
            return (
              <button
                key={id}
                type="button"
                onClick={() => handleTabClick(id)}
                className={`relative shrink-0 p-skew overflow-hidden flex items-center gap-1.5 px-3.5 sm:px-4 py-1.5 border text-[11px] font-black italic uppercase tracking-wider whitespace-nowrap focus-visible:outline-none cursor-pointer transition-[transform,border-color,color,box-shadow] duration-150 ${
                  TAB_CHAOS[idx % TAB_CHAOS.length]
                } ${
                  active
                    ? "text-background border-foreground p-hard-shadow-sm"
                    : "bg-card/90 text-muted-foreground border-border-strong/75 hover:text-foreground hover:border-foreground hover:-translate-y-[1px]"
                }`}
              >
                {active && (
                  <motion.span
                    layoutId="academy-main-tab-plate"
                    transition={MOTION_SPRING.tabIndicator}
                    className="absolute inset-0 bg-foreground z-0"
                  />
                )}
                <span className="relative z-10 p-unskew flex items-center gap-1.5 leading-none">
                  <Icon className="w-3.5 h-3.5 shrink-0" /> {label}
                </span>
              </button>
            );
          })}
        </div>

        <div className="px-1 shrink-0">
          <button
            type="button"
            onClick={() => {
              triggerHaptic("light");
              startGuide("guest_tour", true);
            }}
            className="p-skew p-hard-press px-3 sm:px-3.5 py-1.5 bg-card hover:bg-foreground hover:text-background border border-border-strong hover:border-foreground text-foreground text-[10.5px] font-black italic uppercase tracking-wider cursor-pointer whitespace-nowrap md:rotate-[0.6deg]"
          >
            <span className="p-unskew block leading-none">Replay Aqua Tour</span>
          </button>
        </div>
      </div>

      {/* Tab viewport */}
      <div className="flex-1 overflow-y-auto custom-scrollbar p-3.5 sm:p-5 md:p-6 relative z-10 bg-transparent">
        {activeTab === "sandbox" && (
          <SandboxTab completedGuides={completedGuides} />
        )}

        {activeTab === "simulator" && <SimulatorTab />}

        {activeTab === "theory" && <TheoryTab />}

        {activeTab === "dictionary" && <DictionaryTab />}
      </div>
    </div>
  );
}
