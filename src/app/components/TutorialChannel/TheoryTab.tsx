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
import { BrandLogo } from "../shared/BrandLogo";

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
    <div className="flex flex-col lg:flex-row gap-5 lg:gap-7 max-w-6xl mx-auto h-full font-sans">
      {/* Mobile Quick Jump Strip */}
      <div className="lg:hidden flex gap-2 overflow-x-auto hide-scrollbar py-1 px-1.5 shrink-0">
        {[
          { id: "tags", idx: "01", label: "Market Tags" },
          { id: "rarity", idx: "02", label: "Rarity Scale" },
          { id: "liquidity", idx: "03", label: "Liquidity" },
        ].map((item) => {
          const active = activeSection === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => scrollTo(item.id)}
              className={`p-skew p-hard-press px-3 py-1.5 border text-[10.5px] font-black uppercase tracking-wider whitespace-nowrap cursor-pointer ${
                active
                  ? "bg-foreground text-background border-foreground p-hard-shadow-sm"
                  : "bg-card text-muted-foreground border-border-strong hover:text-foreground"
              }`}
            >
              <span className="p-unskew flex items-center gap-1.5">
                <span className="font-mono text-[9.5px] opacity-70">{item.idx}</span>
                <span>{item.label}</span>
              </span>
            </button>
          );
        })}
      </div>

      {/* Desktop Sidebar Navigation */}
      <nav className="hidden lg:flex flex-col w-56 shrink-0 sticky top-0 self-start md:-rotate-[0.7deg]">
        <div className="relative">
          <div
            aria-hidden="true"
            className="absolute inset-0 translate-x-[5px] translate-y-[5px] bg-foreground/14 border border-foreground/28 p-cut-sm pointer-events-none"
          />
          <div className="relative z-10 p-cut-sm border border-border-strong bg-card overflow-hidden">
            <div className="flex items-center gap-2.5 px-4 py-3.5 bg-background p-halftone border-b border-border-strong text-foreground">
              <GiOpenBook className="w-4 h-4 shrink-0" />
              <h2 className="text-[12px] font-black italic uppercase tracking-widest">
                Market Guide
              </h2>
            </div>
            <div className="flex flex-col gap-2.5 p-3.5">
              {[
                { id: "tags", idx: "01", label: "Market Tags" },
                { id: "rarity", idx: "02", label: "Rarity Scale" },
                { id: "liquidity", idx: "03", label: "Liquidity" },
              ].map((item, idx) => {
                const active = activeSection === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => scrollTo(item.id)}
                    className={`p-skew p-hard-press text-left px-3 py-2 border text-[11px] font-black italic uppercase tracking-wider focus-visible:outline-none cursor-pointer ${
                      idx % 2 === 0 ? "-rotate-[0.6deg]" : "rotate-[0.6deg]"
                    } ${
                      active
                        ? "bg-foreground text-background border-foreground p-hard-shadow-sm"
                        : "bg-popover/60 border-border-strong/60 text-muted-foreground hover:text-foreground hover:border-foreground"
                    }`}
                  >
                    <span className="p-unskew flex items-center gap-2">
                      <span className="font-mono text-[9.5px] opacity-70">{item.idx}</span>
                      <span>{item.label}</span>
                    </span>
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      </nav>

      <div
        id="theory-content"
        onScroll={handleScroll}
        className="flex-1 overflow-y-auto custom-scrollbar pr-0.5 md:pr-2 pb-16 flex flex-col gap-8 min-w-0"
      >
        {/* Intro */}
        <div className="flex flex-col gap-4">
          <div className="relative md:rotate-[0.25deg]">
            <div
              aria-hidden="true"
              className="hidden sm:block absolute inset-0 translate-x-[6px] translate-y-[6px] bg-foreground/14 border border-foreground/28 p-panel pointer-events-none"
            />
            <div className="relative z-10 p-cut-sm sm:p-panel border border-border-strong bg-card overflow-hidden p-zine-hover">
              <div className="relative overflow-hidden bg-background p-halftone px-4 sm:px-6 py-4 border-b border-border-strong flex items-center justify-between gap-3">
                <BrandLogo className="pointer-events-none absolute -right-8 -top-10 w-40 h-40 text-foreground/[0.045] -rotate-[12deg]" />
                <div className="relative z-10 flex flex-col gap-0.5">
                  <span className="font-mono text-[10px] font-bold uppercase tracking-[0.2em] text-muted-foreground">
                    ◆ Academy / Reference
                  </span>
                  <h1 className="text-xl sm:text-2xl font-black italic uppercase tracking-tight text-foreground leading-none">
                    How Market Values Work
                  </h1>
                </div>
                <span
                  aria-hidden="true"
                  className="hidden sm:block absolute right-4 -bottom-5 text-[72px] font-black italic leading-none p-ghost-num opacity-45"
                >
                  03
                </span>
              </div>
              <div className="px-4 sm:px-6 py-3 bg-card">
                <p className="text-[13px] text-muted-foreground leading-relaxed max-w-3xl font-medium">
                  Raw value is only part of a trade. Check a unit&apos;s Status Tag, Rarity, and Liquidity before accepting an offer.
                </p>
              </div>
            </div>
          </div>

          <div className="relative bg-card border border-border-strong p-cut-sm p-4 flex items-start gap-3.5 sm:gap-4 p-zine-hover md:-rotate-[0.35deg] overflow-hidden">
            <BrandLogo className="pointer-events-none absolute -right-8 -bottom-10 w-36 h-36 text-foreground/[0.035] -rotate-[12deg]" />
            <div className="relative shrink-0 -rotate-[2.5deg]">
              <span
                aria-hidden="true"
                className="absolute inset-0 translate-x-[2px] translate-y-[2px] bg-foreground/20 border border-foreground/30 rounded-[2px]"
              />
              <img
                src={AQUA_AVATAR_URL}
                alt="Goddess Aqua"
                referrerPolicy="no-referrer"
                className="relative z-10 w-12 h-12 rounded-[2px] border border-border-strong object-cover object-top bg-muted"
              />
            </div>
            <div className="relative z-10 flex flex-col gap-1 min-w-0">
              <div className="flex items-center gap-2">
                <span className="w-1.5 h-1.5 rotate-45 bg-foreground shrink-0" />
                <span className="text-[11px] font-black uppercase tracking-widest text-foreground">
                  Goddess Aqua&apos;s Advice
                </span>
              </div>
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
        <section id="section-tags" className="flex flex-col gap-3.5">
          <div className="flex items-center gap-2.5 border-b border-border-strong pb-2.5">
            <span className="font-mono text-[11px] font-bold text-muted-foreground">01</span>
            <GiPriceTag className="w-4 h-4 text-foreground shrink-0" />
            <h2 className="text-[17px] font-black italic uppercase tracking-tight text-foreground">
              Market Tags
            </h2>
          </div>
          <p className="text-[13px] text-muted-foreground leading-relaxed font-medium">
            Market tags show where a unit&apos;s price is heading based on
            recent trades. Taking a fair paper trade for a Dropping unit usually
            turns into a loss within a few days.
          </p>

          <div className="bg-card border border-border-strong p-cut-sm overflow-hidden p-hard-shadow-sm">
            <div className="w-full overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="bg-background p-halftone text-muted-foreground text-[10px] font-mono uppercase tracking-widest border-b border-border-strong">
                    <th className="px-4 sm:px-5 py-3 font-bold w-[145px]">Tag</th>
                    <th className="px-4 sm:px-5 py-3 font-bold">What It Means</th>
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
                          className="border-b border-border last:border-0 hover:bg-popover/40 transition-colors"
                        >
                          <td className="px-4 sm:px-5 py-3.5 align-middle">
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
                          <td className="px-4 sm:px-5 py-3.5 text-foreground/90 text-[13px] leading-relaxed font-medium">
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
                          className="border-b border-border last:border-0 hover:bg-popover/40 transition-colors"
                        >
                          <td className="px-4 sm:px-5 py-3.5 align-middle">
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
                          <td className="px-4 sm:px-5 py-3.5 text-foreground/90 text-[13px] leading-relaxed font-medium">
                            {t.def}
                          </td>
                        </tr>
                      ))}

                      <tr className="bg-background p-halftone text-muted-foreground text-[10px] font-mono uppercase tracking-widest border-y border-border-strong">
                        <td colSpan={2} className="px-4 sm:px-5 py-2.5 font-bold">
                          Secondary Multipliers
                        </td>
                      </tr>

                      {THEORY_SECONDARY_TAGS.map((t) => (
                        <tr
                          key={t.tag}
                          className="border-b border-border last:border-0 hover:bg-popover/40 transition-colors"
                        >
                          <td className="px-4 sm:px-5 py-3.5 align-middle">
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
                          <td className="px-4 sm:px-5 py-3.5 text-foreground/90 text-[13px] leading-relaxed font-medium">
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
        <section id="section-rarity" className="flex flex-col gap-3.5">
          <div className="flex items-center gap-2.5 border-b border-border-strong pb-2.5">
            <span className="font-mono text-[11px] font-bold text-muted-foreground">02</span>
            <GiFlame className="w-4 h-4 text-foreground shrink-0" />
            <h2 className="text-[17px] font-black italic uppercase tracking-tight text-foreground">
              Rarity Scale (0 to 20)
            </h2>
          </div>
          <p className="text-[13px] text-muted-foreground leading-relaxed font-medium">
            Rarity measures how few copies of a unit exist across the game.
            Scarce units hold their value much better over time than common
            units with temporary update hype.
          </p>

          <div className="bg-card border border-border-strong p-cut-sm overflow-hidden p-hard-shadow-sm">
            <div className="w-full overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="bg-background p-halftone text-muted-foreground text-[10px] font-mono uppercase tracking-widest border-b border-border-strong">
                    <th className="px-4 sm:px-5 py-3 font-bold w-[100px] text-center">
                      Rarity
                    </th>
                    <th className="px-4 sm:px-5 py-3 font-bold">Supply Level</th>
                  </tr>
                </thead>
                <tbody>
                  {THEORY_RARITY_SCALE.map((r) => (
                    <tr
                      key={r.val}
                      className="border-b border-border last:border-0 hover:bg-popover/40 transition-colors"
                    >
                      <td className="px-4 sm:px-5 py-3 align-middle text-center bg-popover/30 border-r border-border">
                        <span
                          className="p-skew inline-block text-[11.5px] font-black font-mono px-2.5 py-0.5 border border-black/20"
                          style={{
                            backgroundColor: r.color,
                            color: r.textColor,
                          }}
                        >
                          <span className="p-unskew block">{r.val}</span>
                        </span>
                      </td>
                      <td className="px-4 sm:px-5 py-3 text-foreground/90 text-[13px] leading-relaxed font-medium">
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
        <section id="section-liquidity" className="flex flex-col gap-3.5">
          <div className="flex items-center gap-2.5 border-b border-border-strong pb-2.5">
            <span className="font-mono text-[11px] font-bold text-muted-foreground">03</span>
            <GiWaterDrop className="w-4 h-4 text-foreground shrink-0" />
            <h2 className="text-[17px] font-black italic uppercase tracking-tight text-foreground">
              Liquidity
            </h2>
          </div>
          <p className="text-[13px] text-muted-foreground leading-relaxed font-medium">
            Liquidity tells you how fast you can trade a unit away at its listed
            value.{" "}
            <strong className="text-foreground">Paper value does not matter without liquidity.</strong> A
            high-value unit with Low liquidity can take weeks to find a buyer.
          </p>

          <div className="bg-card border border-border-strong p-cut-sm overflow-hidden p-hard-shadow-sm">
            <div className="w-full overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="bg-background p-halftone text-muted-foreground text-[10px] font-mono uppercase tracking-widest border-b border-border-strong">
                    <th className="px-4 sm:px-5 py-3 font-bold w-[120px] text-center">
                      Score
                    </th>
                    <th className="px-4 sm:px-5 py-3 font-bold">What to Expect</th>
                  </tr>
                </thead>
                <tbody>
                  {THEORY_LIQUIDITY_SCALE.map((s) => (
                    <tr
                      key={s.val}
                      className="border-b border-border last:border-0 hover:bg-popover/40 transition-colors"
                    >
                      <td className="px-4 sm:px-5 py-3 align-middle text-center bg-popover/30 border-r border-border">
                        <span
                          className="text-[11.5px] font-black uppercase font-mono px-2 py-1"
                          style={{ color: s.color }}
                        >
                          {s.val}
                        </span>
                      </td>
                      <td className="px-4 sm:px-5 py-3 text-foreground/90 text-[13px] font-medium">
                        {s.def}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </section>
      </div>
    </div>
  );
}
