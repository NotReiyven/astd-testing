import React, { useState } from "react";
import {
  GiOpenBook,
  GiPriceTag,
  GiFlame,
  GiWaterDrop,
} from "react-icons/gi";
import {
  THEORY_STATUS_TAGS,
  THEORY_SECONDARY_TAGS,
  THEORY_RARITY_SCALE,
  THEORY_LIQUIDITY_SCALE,
  GRID_STATUS_CFG,
} from "../../../data";
import { useUnits } from "../../../context/UnitContext";

const AQUA_AVATAR_URL =
  "https://static.wikia.nocookie.net/allstartd/images/c/c7/Water_Goddess.png";

export function TheoryTab() {
  const { tags: dynamicTags } = useUnits();
  const [activeSection, setActiveSection] = useState<string>("tags");

  const handleScroll = (e: React.UIEvent<HTMLDivElement>) => {
    const sections = ["tags", "rarity", "liquidity"];
    const scrollPos = e.currentTarget.scrollTop;

    for (const section of sections) {
      const el = document.getElementById(`section-${section}`);
      if (el && el.offsetTop <= scrollPos + 100) {
        setActiveSection(section);
      }
    }
  };

  const scrollTo = (id: string) => {
    const container = document.getElementById("theory-content");
    const el = document.getElementById(`section-${id}`);
    if (container && el) {
      container.scrollTo({ top: el.offsetTop - 20, behavior: "smooth" });
    }
  };

  return (
    <div className="flex flex-col md:flex-row gap-6 max-w-6xl mx-auto h-full font-sans">
      {/* Sidebar Navigation */}
      <nav className="hidden lg:flex flex-col w-56 shrink-0 sticky top-0 self-start game-chamfer border-2 border-border bg-card p-4 shadow-sm">
        <div className="flex items-center gap-2.5 mb-4 pb-3 border-b-2 border-border text-foreground">
          <GiOpenBook className="w-5 h-5 text-primary" />
          <h2 className="text-[14px] font-black italic uppercase tracking-wider">
            Market Guide
          </h2>
        </div>
        <div className="flex flex-col gap-2">
          {[
            { id: "tags", label: "Market Tags" },
            { id: "rarity", label: "Rarity Scale" },
            { id: "liquidity", label: "Liquidity" },
          ].map((item) => {
            const active = activeSection === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => scrollTo(item.id)}
                className={`game-skew ${active ? "game-sheen" : ""} text-left px-3.5 py-2 border-2 text-[12px] font-black italic uppercase tracking-wider transition-colors focus-visible:outline-none cursor-pointer ${
                  active
                    ? "bg-primary text-primary-foreground border-primary"
                    : "bg-popover/60 border-border text-muted-foreground hover:text-foreground hover:border-primary/50"
                }`}
              >
                <span className="game-unskew block">{item.label}</span>
              </button>
            );
          })}
        </div>
      </nav>

      <div
        id="theory-content"
        onScroll={handleScroll}
        className="flex-1 overflow-y-auto custom-scrollbar pr-1 md:pr-2 pb-16 flex flex-col gap-8 min-w-0"
      >
        {/* Intro */}
        <div className="flex flex-col gap-4">
          <div className="game-chamfer border-2 border-border bg-card overflow-hidden shadow-md">
            <div className="game-header-bar relative overflow-hidden px-5 py-3.5 border-b-2 border-border flex items-center gap-2.5">
              <div className="absolute inset-0 game-halftone pointer-events-none opacity-40" />
              <GiOpenBook className="relative z-10 w-5 h-5 text-white shrink-0" />
              <h1 className="relative z-10 text-xl md:text-2xl font-black italic uppercase tracking-wider text-white game-text-outline">
                How Market Values Work
              </h1>
            </div>
            <div className="px-5 py-3 bg-popover/40">
              <p className="text-[13.5px] text-muted-foreground leading-relaxed max-w-3xl font-medium">
                Raw value is only part of a trade. Check a unit&apos;s Status Tag, Rarity, and Liquidity before accepting an offer.
              </p>
            </div>
          </div>

          <div className="bg-card border-2 border-border border-l-[4px] border-l-primary game-chamfer-sm p-4 flex items-start gap-4 shadow-sm">
            <img
              src={AQUA_AVATAR_URL}
              alt="Goddess Aqua"
              referrerPolicy="no-referrer"
              className="w-12 h-12 game-chamfer-sm border-2 border-border object-cover object-top shrink-0 bg-muted"
            />
            <div className="flex flex-col gap-1">
              <span className="text-[12px] font-black italic uppercase tracking-wider text-foreground">
                Goddess Aqua&apos;s Advice
              </span>
              <p className="text-[13px] text-muted-foreground leading-relaxed">
                &ldquo;Listen up! Even if two units have the exact same value
                number, a Rising unit with High Liquidity will get you rich,
                while an Inflated or Dropping unit will leave you broke like
                Kazuma! Read the tags below so you don&apos;t get tricked!&rdquo;
              </p>
            </div>
          </div>
        </div>

        {/* Status Tags */}
        <section id="section-tags" className="flex flex-col gap-4">
          <div className="flex items-center gap-2.5 border-b-2 border-border pb-2.5">
            <GiPriceTag className="w-5 h-5 text-primary" />
            <h2 className="text-[18px] font-black italic uppercase tracking-wider text-foreground">
              Market Tags
            </h2>
          </div>
          <p className="text-[13.5px] text-muted-foreground leading-relaxed font-medium">
            Market tags show where a unit&apos;s price is heading based on
            recent trades. Taking a fair paper trade for a Dropping unit usually
            turns into a loss within a few days.
          </p>

          <div className="bg-card border-2 border-border game-chamfer overflow-hidden shadow-sm">
            <div className="w-full overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="bg-popover/70 text-muted-foreground text-[10px] uppercase tracking-widest border-b-2 border-border">
                    <th className="px-5 py-3.5 font-black w-[150px]">Tag</th>
                    <th className="px-5 py-3.5 font-black">What It Means</th>
                  </tr>
                </thead>
                <tbody>
                  {dynamicTags && dynamicTags.length > 0 ? (
                    dynamicTags.map((t) => {
                      const cfg = GRID_STATUS_CFG[t.slug as keyof typeof GRID_STATUS_CFG];
                      const bg = cfg?.bg || t.bg || "rgba(30, 33, 36, 0.95)";
                      const border = cfg?.border || t.border || "rgba(255, 255, 255, 0.25)";
                      return (
                        <tr
                          key={t.slug}
                          className="border-b-2 border-border last:border-0 hover:bg-muted/40 transition-colors"
                        >
                          <td className="px-5 py-3.5 align-middle">
                            <span
                              className="game-skew game-sheen text-xs font-black italic tracking-wider uppercase px-2.5 py-1 border-2 block text-center w-full shadow-xs select-none text-white"
                              style={{
                                backgroundColor: bg,
                                borderColor: border,
                              }}
                            >
                              <span className="game-unskew block game-text-outline">{t.tag}</span>
                            </span>
                          </td>
                          <td className="px-5 py-3.5 text-foreground text-[13px] leading-relaxed font-medium">
                            {t.def}
                          </td>
                        </tr>
                      );
                    })
                  ) : (
                    <>
                      {THEORY_STATUS_TAGS.map((t) => (
                        <tr
                          key={t.tag}
                          className="border-b-2 border-border last:border-0 hover:bg-muted/40 transition-colors"
                        >
                          <td className="px-5 py-3.5 align-middle">
                            <span
                              className="game-skew game-sheen text-xs font-black italic tracking-wider uppercase px-2.5 py-1 border-2 block text-center w-full shadow-xs select-none text-white"
                              style={{
                                backgroundColor: t.bg,
                                borderColor: t.border,
                              }}
                            >
                              <span className="game-unskew block game-text-outline">{t.tag}</span>
                            </span>
                          </td>
                          <td className="px-5 py-3.5 text-foreground text-[13px] leading-relaxed font-medium">
                            {t.def}
                          </td>
                        </tr>
                      ))}

                      <tr className="bg-popover/70 text-muted-foreground text-[10px] uppercase tracking-widest border-y-2 border-border">
                        <td colSpan={2} className="px-5 py-3 font-black">
                          Secondary Multipliers
                        </td>
                      </tr>

                      {THEORY_SECONDARY_TAGS.map((t) => (
                        <tr
                          key={t.tag}
                          className="border-b-2 border-border last:border-0 hover:bg-muted/40 transition-colors"
                        >
                          <td className="px-5 py-3.5 align-middle">
                            <span
                              className="game-skew game-sheen text-xs font-black italic tracking-wider uppercase px-2.5 py-1 border-2 block text-center w-full shadow-xs select-none text-white"
                              style={{
                                backgroundColor: t.bg,
                                borderColor: t.border,
                              }}
                            >
                              <span className="game-unskew block game-text-outline">{t.tag}</span>
                            </span>
                          </td>
                          <td className="px-5 py-3.5 text-foreground text-[13px] leading-relaxed font-medium">
                            {t.def}
                          </td>
                        </tr>
                      ))}
                    </>
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </section>

        {/* Rarity */}
        <section id="section-rarity" className="flex flex-col gap-4">
          <div className="flex items-center gap-2.5 border-b-2 border-border pb-2.5">
            <GiFlame className="w-5 h-5 text-[#FAA61A]" />
            <h2 className="text-[18px] font-black italic uppercase tracking-wider text-foreground">
              Rarity Scale (0 to 20)
            </h2>
          </div>
          <p className="text-[13.5px] text-muted-foreground leading-relaxed font-medium">
            Rarity measures how few copies of a unit exist across the game.
            Scarce units hold their value much better over time than common
            units with temporary update hype.
          </p>

          <div className="bg-card border-2 border-border game-chamfer overflow-hidden shadow-sm">
            <div className="w-full overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="bg-popover/70 text-muted-foreground text-[10px] uppercase tracking-widest border-b-2 border-border">
                    <th className="px-5 py-3.5 font-black w-[100px] text-center">
                      Rarity
                    </th>
                    <th className="px-5 py-3.5 font-black">Supply Level</th>
                  </tr>
                </thead>
                <tbody>
                  {THEORY_RARITY_SCALE.map((r) => (
                    <tr
                      key={r.val}
                      className="border-b-2 border-border last:border-0 hover:bg-muted/40 transition-colors"
                    >
                      <td className="px-5 py-3 align-middle text-center bg-popover/50 border-r-2 border-border">
                        <span
                          className="game-skew inline-block text-[12px] font-black font-mono px-2.5 py-0.5 border border-white/20"
                          style={{
                            backgroundColor: r.color,
                            color: r.textColor,
                          }}
                        >
                          <span className="game-unskew block">{r.val}</span>
                        </span>
                      </td>
                      <td className="px-5 py-3 text-foreground text-[13px] leading-relaxed font-medium">
                        {r.def}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </section>

        {/* Liquidity */}
        <section id="section-liquidity" className="flex flex-col gap-4">
          <div className="flex items-center gap-2.5 border-b-2 border-border pb-2.5">
            <GiWaterDrop className="w-5 h-5 text-[#23a559]" />
            <h2 className="text-[18px] font-black italic uppercase tracking-wider text-foreground">
              Liquidity
            </h2>
          </div>
          <p className="text-[13.5px] text-muted-foreground leading-relaxed font-medium">
            Liquidity tells you how fast you can trade a unit away at its listed
            value.{" "}
            <strong className="text-foreground">Paper value does not matter without liquidity.</strong> A
            high-value unit with Low liquidity can take weeks to find a buyer.
          </p>

          <div className="bg-card border-2 border-border game-chamfer overflow-hidden shadow-sm">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-popover/70 text-muted-foreground text-[10px] uppercase tracking-widest border-b-2 border-border">
                  <th className="px-5 py-3.5 font-black w-[120px] text-center">
                    Score
                  </th>
                  <th className="px-5 py-3.5 font-black">What to Expect</th>
                </tr>
              </thead>
              <tbody>
                {THEORY_LIQUIDITY_SCALE.map((s) => (
                  <tr
                    key={s.val}
                    className="border-b-2 border-border last:border-0 hover:bg-muted/40 transition-colors"
                  >
                    <td className="px-5 py-3 align-middle text-center bg-popover/50 border-r-2 border-border">
                      <span
                        className="text-[12px] font-black italic uppercase font-mono px-2 py-1"
                        style={{ color: s.color }}
                      >
                        {s.val}
                      </span>
                    </td>
                    <td className="px-5 py-3 text-foreground text-[13px] font-medium">
                      {s.def}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      </div>
    </div>
  );
}
