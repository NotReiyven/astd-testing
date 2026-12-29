
import {
  GiChecklist,
  GiCrossedSwords,
  GiOpenBook,
  GiFairyWand,
} from "react-icons/gi";
import { GuideType } from "../guides/AquaGuideOverlay";
import { triggerHaptic } from "../../../data/helpers";

import { SandboxTab } from "./SandboxTab";
import { SimulatorTab } from "./SimulatorTab";
import { TheoryTab } from "./TheoryTab";
import { DictionaryTab } from "./DictionaryTab";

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

  return (
    <div className="flex-1 flex flex-col overflow-hidden h-full select-none font-sans relative bg-canvas-diagonal text-foreground">
      <style>{`
        .custom-scrollbar::-webkit-scrollbar { width: 6px; }
        .custom-scrollbar::-webkit-scrollbar-track { background: transparent; }
        .custom-scrollbar::-webkit-scrollbar-thumb { background: var(--border); border-radius: 3px; }
      `}</style>

      {/* Navigation tabs */}
      <div className="flex-shrink-0 px-4 md:px-6 py-3 border-b-2 border-border bg-card relative z-40 shadow-sm flex flex-wrap items-center justify-between gap-2">
        <div
          className="flex gap-1.5 overflow-x-auto hide-scrollbar py-0.5 px-1"
          onTouchStart={(e) => e.stopPropagation()}
          onTouchMove={(e) => e.stopPropagation()}
        >
          {(
            [
              { id: "sandbox", label: "Academy Checklist", Icon: GiChecklist },
              { id: "simulator", label: "Mock Trades", Icon: GiCrossedSwords },
              { id: "theory", label: "Market Guide", Icon: GiOpenBook },
              { id: "dictionary", label: "Custom Slang", Icon: GiFairyWand },
            ] as const
          ).map(({ id, label, Icon }) => {
            const active = activeTab === id;
            return (
              <button
                key={id}
                type="button"
                onClick={() => handleTabClick(id)}
                className={`game-skew ${active ? "game-sheen" : ""} flex items-center gap-1.5 px-4 py-1.5 border-2 text-[11.5px] font-black italic uppercase tracking-wider transition-[transform,background-color,color,border-color] duration-150 whitespace-nowrap active:scale-95 focus-visible:outline-none cursor-pointer ${
                  active
                    ? "bg-primary text-primary-foreground border-primary shadow-sm"
                    : "bg-popover/70 text-muted-foreground border-border hover:text-foreground hover:border-primary/50"
                }`}
              >
                <span className="game-unskew flex items-center gap-1.5">
                  <Icon className="w-3.5 h-3.5" /> {label}
                </span>
              </button>
            );
          })}
        </div>

        <button
          type="button"
          onClick={() => {
            triggerHaptic("light");
            startGuide("guest_tour", true);
          }}
          className="game-skew px-3.5 py-1.5 bg-popover hover:bg-muted border-2 border-border hover:border-primary/50 text-foreground text-[11px] font-black italic uppercase tracking-wider transition-colors cursor-pointer"
        >
          <span className="game-unskew block">Replay Aqua Tour</span>
        </button>
      </div>

      {/* Tab viewport */}
      <div className="flex-1 overflow-y-auto custom-scrollbar p-4 md:p-6 relative z-10 bg-transparent">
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
