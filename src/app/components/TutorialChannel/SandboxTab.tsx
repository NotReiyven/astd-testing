import { useState, useEffect, useMemo } from "react";
import {
  GiAbacus,
  GiLockedFortress,
  GiFairyWand,
  GiShieldEchoes,
  GiScrollUnfurled,
  GiMegaphone,
  GiTrophyCup,
  GiBookmark,
  GiOpenBook,
} from "react-icons/gi";
import { useTradeStore } from "../../../store/useTradeStore";
import { useInventoryStore } from "../../../store/useInventoryStore";
import { useAuthStore } from "../../../store/useAuthStore";
import { getUnitAssetUrl, triggerHaptic } from "../../../data/helpers";
import { TraderLicenseModal } from "./TraderLicenseModal";
import { BrandLogo } from "../shared/BrandLogo";

const CHECKLIST_ROW_CHAOS = [
  "md:-rotate-[0.3deg]",
  "md:rotate-[0.25deg]",
  "md:-rotate-[0.18deg]",
  "md:rotate-[0.32deg]",
];

interface SandboxTabProps {
  completedGuides: Record<string, boolean>;
}

const FIRE_ZIO_AVATAR = getUnitAssetUrl("firezio") || "";
const AQUA_AVATAR_URL =
  "https://static.wikia.nocookie.net/allstartd/images/c/c7/Water_Goddess.png";

const IconArrowRight = ({
  className = "w-3 h-3",
}: {
  className?: string;
}) => (
  <svg
    viewBox="0 0 16 16"
    fill="none"
    className={className}
    stroke="currentColor"
    strokeWidth="2"
    strokeLinecap="round"
    strokeLinejoin="round"
  >
    <path d="M3 8H13M9 4L13 8L9 12" />
  </svg>
);

const IconCheckCircle = ({
  className = "w-5 h-5",
}: {
  className?: string;
}) => (
  <svg
    viewBox="0 0 16 16"
    fill="none"
    className={className}
    stroke="currentColor"
    strokeWidth="1.8"
    strokeLinecap="round"
    strokeLinejoin="round"
  >
    <circle cx="8" cy="8" r="6.25" />
    <path d="M5.5 8.2L7.2 9.9L10.8 6.3" />
  </svg>
);

const IconCircle = ({ className = "w-5 h-5" }: { className?: string }) => (
  <svg
    viewBox="0 0 16 16"
    fill="none"
    className={className}
    stroke="currentColor"
    strokeWidth="1.8"
  >
    <circle cx="8" cy="8" r="6.25" />
  </svg>
);

export function SandboxTab({ completedGuides }: SandboxTabProps) {
  const { giveItems, getItems, pinnedIds, presets } = useTradeStore();
  const { items, wishlistItems } = useInventoryStore();
  const { profile, loginWithDiscord } = useAuthStore();

  const [showCertificate, setShowCertificate] = useState(false);
  const [activeSection, setActiveSection] = useState<string>("fundamentals");

  // Derived Task States (one-way latch || live state)
  const hasGiveGet =
    Boolean(completedGuides.hasGiveGet) ||
    giveItems.length > 0 ||
    getItems.length > 0;
  const hasPinned = Boolean(completedGuides.hasPinned) || pinnedIds.length > 0;
  const hasFiltered = Boolean(completedGuides.hasFiltered);
  const hasUsedParser = Boolean(completedGuides.hasUsedParser);
  const hasPresets = Boolean(completedGuides.hasPresets) || presets.length > 0;
  const hasPassedSim = Boolean(completedGuides.hasPassedSim);

  const hasLogin = Boolean(completedGuides.hasLogin) || Boolean(profile);
  const hasVault = Boolean(completedGuides.hasVault) || items.length > 0;
  const hasWishlist =
    Boolean(completedGuides.hasWishlist) || wishlistItems.length > 0;
  const hasPostedAd = Boolean(completedGuides.hasPostedAd);

  const handleNavigate = (channel: string) => {
    triggerHaptic("light");
    window.document.dispatchEvent(
      new CustomEvent("navigate", { detail: channel })
    );
  };

  const handleOpenCalc = () => {
    triggerHaptic("light");
    window.dispatchEvent(new Event("open-analyzer"));
  };

  const switchToSimulator = () => {
    triggerHaptic("light");
    window.dispatchEvent(
      new CustomEvent("set-tutorial-tab", { detail: "simulator" })
    );
  };

  const scrollToSection = (id: string) => {
    triggerHaptic("light");
    setActiveSection(id);
    const el = document.getElementById(`section-${id}`);
    if (el) {
      el.scrollIntoView({ behavior: "smooth", block: "start" });
    }
  };

  const phase1Tasks = useMemo(
    () => [
      {
        id: "filter",
        title: "Market Research",
        desc: "Filter or sort the live Value List to compare units.",
        isDone: hasFiltered,
        action: (
          <button
            type="button"
            onClick={() => handleNavigate("value-list")}
            className="p-skew p-hard-press flex items-center gap-1.5 px-3 py-1.5 bg-card hover:bg-popover border border-border-strong hover:border-foreground text-foreground text-[10.5px] font-black uppercase tracking-wider cursor-pointer focus-visible:outline-none"
          >
            <span className="p-unskew flex items-center gap-1.5">
              Value List <IconArrowRight className="w-3 h-3" />
            </span>
          </button>
        ),
      },
      {
        id: "trade",
        title: "Build a Trade",
        desc: "Add any unit to Give or Get in the Calculator.",
        isDone: hasGiveGet,
        action: (
          <button
            type="button"
            onClick={() => handleNavigate("value-list")}
            className="p-skew p-hard-press flex items-center gap-1.5 px-3 py-1.5 bg-card hover:bg-popover border border-border-strong hover:border-foreground text-foreground text-[10.5px] font-black uppercase tracking-wider cursor-pointer focus-visible:outline-none"
          >
            <span className="p-unskew flex items-center gap-1.5">
              Value List <IconArrowRight className="w-3 h-3" />
            </span>
          </button>
        ),
      },
      {
        id: "pin",
        title: "Lock Assets",
        desc: "Pin a unit in the Calculator so it stays locked when clearing.",
        isDone: hasPinned,
        action: (
          <button
            type="button"
            onClick={handleOpenCalc}
            className="p-skew p-hard-press flex items-center gap-1.5 px-3 py-1.5 bg-card hover:bg-popover border border-border-strong hover:border-foreground text-foreground text-[10.5px] font-black uppercase tracking-wider cursor-pointer focus-visible:outline-none"
          >
            <span className="p-unskew flex items-center gap-1.5">
              <GiAbacus className="w-3.5 h-3.5" /> Calculator
            </span>
          </button>
        ),
      },
      {
        id: "parser",
        title: "Smart Import",
        desc: "Click the Wand in the Calculator (or press Ctrl+V) to import text trades.",
        isDone: hasUsedParser,
        action: (
          <button
            type="button"
            onClick={handleOpenCalc}
            className="p-skew p-hard-press flex items-center gap-1.5 px-3 py-1.5 bg-card hover:bg-popover border border-border-strong hover:border-foreground text-foreground text-[10.5px] font-black uppercase tracking-wider cursor-pointer focus-visible:outline-none"
          >
            <span className="p-unskew flex items-center gap-1.5">
              <GiFairyWand className="w-3.5 h-3.5" /> Parser
            </span>
          </button>
        ),
      },
      {
        id: "preset",
        title: "Trade Loadouts",
        desc: "Click the Bookmark icon in the Calculator to save a preset.",
        isDone: hasPresets,
        action: (
          <button
            type="button"
            onClick={handleOpenCalc}
            className="p-skew p-hard-press flex items-center gap-1.5 px-3 py-1.5 bg-card hover:bg-popover border border-border-strong hover:border-foreground text-foreground text-[10.5px] font-black uppercase tracking-wider cursor-pointer focus-visible:outline-none"
          >
            <span className="p-unskew flex items-center gap-1.5">
              <GiBookmark className="w-3.5 h-3.5" /> Presets
            </span>
          </button>
        ),
      },
      {
        id: "sim",
        title: "Certification",
        desc: "Score points in the Mock Trades simulator.",
        isDone: hasPassedSim,
        action: (
          <button
            type="button"
            onClick={switchToSimulator}
            className="p-skew p-hard-press flex items-center gap-1.5 px-3.5 py-1.5 bg-foreground text-background border border-foreground text-[10.5px] font-black uppercase tracking-wider cursor-pointer focus-visible:outline-none p-hard-shadow-sm"
          >
            <span className="p-unskew flex items-center gap-1.5">
              <GiTrophyCup className="w-3.5 h-3.5" /> Mock Trades
            </span>
          </button>
        ),
      },
    ],
    [
      hasFiltered,
      hasGiveGet,
      hasPinned,
      hasUsedParser,
      hasPresets,
      hasPassedSim,
    ]
  );

  const phase2Tasks = useMemo(
    () => [
      {
        id: "auth",
        title: "Discord Login",
        desc: "Sign in with Discord to unlock your Vault and Trade Ads.",
        isDone: hasLogin,
        action: (
          <button
            type="button"
            onClick={() => {
              triggerHaptic("medium");
              loginWithDiscord();
            }}
            className="p-skew p-hard-press flex items-center gap-1.5 px-3.5 py-1.5 bg-foreground text-background border border-foreground text-[10.5px] font-black uppercase tracking-wider cursor-pointer focus-visible:outline-none p-hard-shadow-sm"
          >
            <span className="p-unskew block">Login</span>
          </button>
        ),
      },
      {
        id: "vault",
        title: "Vault Sync",
        desc: "Add an owned unit to your personal Inventory.",
        isDone: hasVault,
        action: (
          <button
            type="button"
            onClick={() => handleNavigate("inventory")}
            className="p-skew p-hard-press flex items-center gap-1.5 px-3 py-1.5 bg-card hover:bg-popover border border-border-strong hover:border-foreground text-foreground text-[10.5px] font-black uppercase tracking-wider cursor-pointer focus-visible:outline-none"
          >
            <span className="p-unskew flex items-center gap-1.5">
              <GiScrollUnfurled className="w-3.5 h-3.5" /> Inventory
            </span>
          </button>
        ),
      },
      {
        id: "wishlist",
        title: "Target Wishlist",
        desc: "Add a unit you are hunting for to your Wishlist.",
        isDone: hasWishlist,
        action: (
          <button
            type="button"
            onClick={() => handleNavigate("inventory")}
            className="p-skew p-hard-press flex items-center gap-1.5 px-3 py-1.5 bg-card hover:bg-popover border border-border-strong hover:border-foreground text-foreground text-[10.5px] font-black uppercase tracking-wider cursor-pointer focus-visible:outline-none"
          >
            <span className="p-unskew flex items-center gap-1.5">
              <GiScrollUnfurled className="w-3.5 h-3.5" /> Wishlist
            </span>
          </button>
        ),
      },
      {
        id: "ads",
        title: "Post a Trade Ad",
        desc: "Publish a listing to the live Trading Board.",
        isDone: hasPostedAd,
        action: (
          <button
            type="button"
            onClick={() => handleNavigate("trading-ads")}
            className="p-skew p-hard-press flex items-center gap-1.5 px-3 py-1.5 bg-card hover:bg-popover border border-border-strong hover:border-foreground text-foreground text-[10.5px] font-black uppercase tracking-wider cursor-pointer focus-visible:outline-none"
          >
            <span className="p-unskew flex items-center gap-1.5">
              <GiMegaphone className="w-3.5 h-3.5" /> Board
            </span>
          </button>
        ),
      },
    ],
    [hasLogin, hasVault, hasWishlist, hasPostedAd, loginWithDiscord]
  );

  const totalTasks = phase1Tasks.length + phase2Tasks.length;
  const completedTasks =
    phase1Tasks.filter((t) => t.isDone).length +
    phase2Tasks.filter((t) => t.isDone).length;
  const progressPct = (completedTasks / totalTasks) * 100;

  const phase1Done = phase1Tasks.every((t) => t.isDone);
  const phase2Done = phase2Tasks.every((t) => t.isDone);
  const issueDate = new Date().toLocaleDateString("en-US", {
    year: "numeric",
    month: "short",
    day: "numeric",
  });

  useEffect(() => {
    if (phase1Done && !localStorage.getItem("astd_seen_cert_v2")) {
      setShowCertificate(true);
      localStorage.setItem("astd_seen_cert_v2", "true");
    }
  }, [phase1Done]);

  return (
    <div className="flex flex-col md:flex-row gap-5 md:gap-7 max-w-6xl mx-auto pb-12 font-sans select-none animate-fade-in w-full">
      <TraderLicenseModal
        isOpen={showCertificate}
        onClose={() => setShowCertificate(false)}
        holderName={profile?.username || "Guest Trader"}
        avatarUrl={profile?.avatar_url}
        discordId={profile?.discord_id}
        userId={profile?.id}
        issueDate={issueDate}
        fireZioAvatar={FIRE_ZIO_AVATAR}
        tasks={[
          ...phase1Tasks.map((t) => ({
            id: t.id,
            title: t.title,
            isDone: t.isDone,
            phase: 1 as const,
          })),
          ...phase2Tasks.map((t) => ({
            id: t.id,
            title: t.title,
            isDone: t.isDone,
            phase: 2 as const,
          })),
        ]}
        completedTasks={completedTasks}
        totalTasks={totalTasks}
        vaultCount={items.length}
        wishlistCount={wishlistItems.length}
        presetsCount={presets.length}
        isVerified={phase2Done && phase1Done}
      />

      {/* SIDEBAR NAVIGATION */}
      <nav className="hidden md:flex flex-col w-56 shrink-0 sticky top-0 self-start md:-rotate-[0.7deg]">
        <div className="relative">
          <div
            aria-hidden="true"
            className="absolute inset-0 translate-x-[5px] translate-y-[5px] bg-foreground/14 border border-foreground/28 p-cut-sm pointer-events-none"
          />
          <div className="relative z-10 p-cut-sm border border-border-strong bg-card overflow-hidden">
            <div className="flex items-center gap-2.5 px-4 py-3.5 bg-background p-halftone border-b border-border-strong text-foreground">
              <GiOpenBook className="w-4 h-4 shrink-0" />
              <h2 className="text-[12px] font-black italic uppercase tracking-widest">
                Checklist
              </h2>
            </div>
            <div className="flex flex-col gap-2.5 p-3.5">
              {[
                { id: "fundamentals", idx: "01", label: "Fundamentals" },
                { id: "verified", idx: "02", label: "Verified Trader" },
              ].map((item, idx) => {
                const active = activeSection === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => scrollToSection(item.id)}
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

      {/* MAIN CHECKLIST CONTENT CONTAINER */}
      <div className="flex-1 flex flex-col gap-5 sm:gap-6 min-w-0">
        {/* Header & Progress */}
        <div className="relative md:rotate-[0.3deg]">
          <div
            aria-hidden="true"
            className="hidden sm:block absolute inset-0 translate-x-[6px] translate-y-[6px] bg-foreground/14 border border-foreground/28 p-panel pointer-events-none"
          />
          <div className="relative z-10 p-cut-sm sm:p-panel border border-border-strong bg-card overflow-hidden p-zine-hover">
            <div className="relative overflow-hidden bg-background p-halftone px-4 sm:px-6 py-4 border-b border-border-strong flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <BrandLogo className="pointer-events-none absolute -right-8 -top-10 w-40 h-40 text-foreground/[0.045] -rotate-[12deg]" />
              <div className="relative z-10 flex flex-col gap-0.5">
                <span className="font-mono text-[10px] font-bold uppercase tracking-[0.2em] text-muted-foreground">
                  ◆ Academy / Checklist
                </span>
                <h2 className="text-xl sm:text-2xl font-black italic uppercase tracking-tight text-foreground leading-none">
                  Academy Checklist
                </h2>
              </div>

              <div className="relative z-10 flex items-center gap-3 w-full sm:w-64 shrink-0">
                <span className="font-mono text-[10px] font-bold uppercase tracking-widest text-muted-foreground">
                  Progress
                </span>
                <div className="flex-1 h-2.5 p-skew bg-popover border border-border-strong overflow-hidden">
                  <div
                    className={`h-full w-full origin-left transition-transform duration-700 ease-out ${
                      completedTasks === totalTasks ? "bg-emerald-500" : "bg-foreground"
                    }`}
                    style={{ transform: `scaleX(${progressPct / 100})` }}
                  />
                </div>
                <span className="font-mono text-xs font-black text-foreground tabular-nums">
                  {completedTasks}/{totalTasks}
                </span>
              </div>

              <span
                aria-hidden="true"
                className="hidden md:block absolute right-4 -bottom-5 text-[72px] font-black italic leading-none p-ghost-num opacity-45"
              >
                {String(completedTasks).padStart(2, "0")}
              </span>
            </div>
            <div className="px-4 sm:px-6 py-3 bg-card">
              <p className="text-muted-foreground text-[13px] font-medium">
                Try each tool below to learn the ropes and unlock your Trader License.
              </p>
            </div>
          </div>
        </div>

        {/* Aqua Coaching Banner */}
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
                Goddess Aqua
              </span>
            </div>
            <p className="text-[13px] text-muted-foreground leading-relaxed">
              {completedTasks === 0 &&
                "\"Hey! Don't just stare at the list like Kazuma slacking off at the guild! Click any button below to test the Value List, the Calculator, and Mock Trades!\""}
              {completedTasks > 0 &&
                !phase1Done &&
                `"Ooh, ${completedTasks} down already! Keep going! Once you finish all 6 Fundamentals tasks, Fire Zio and I will sign your Official Trader License!"`}
              {phase1Done &&
                "\"Hehehe, look at you clearing the Fundamentals! I knew my divine coaching worked! Don't forget to check out your Trader License!\""}
            </p>
          </div>
        </div>

        {phase1Done && (
          <div className="bg-card border border-border-strong p-cut-sm p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-hard-shadow-sm">
            <div className="flex items-center gap-3">
              <div className="w-8 h-8 rounded-[2px] bg-popover flex items-center justify-center border border-border-strong shrink-0">
                <GiShieldEchoes className="w-4 h-4 text-emerald-500" />
              </div>
              <div className="flex items-center gap-2">
                <span className="w-2 h-2 rotate-45 bg-emerald-500 shrink-0" />
                <span className="text-[13px] font-black uppercase tracking-wider text-foreground">
                  Fundamentals Completed
                </span>
              </div>
            </div>
            <div className="px-1">
              <button
                type="button"
                onClick={() => {
                  triggerHaptic("light");
                  setShowCertificate(true);
                }}
                className="p-skew p-hard-press w-full sm:w-auto px-4 py-1.5 bg-foreground text-background border border-foreground text-[11px] font-black uppercase tracking-wider cursor-pointer p-hard-shadow-sm"
              >
                <span className="p-unskew block">View Certificate</span>
              </button>
            </div>
          </div>
        )}

        {/* Phase 1 List (Fundamentals I) */}
        <div
          id="section-fundamentals"
          className="flex flex-col gap-2.5 scroll-mt-6"
        >
          <div className="flex items-center gap-2 px-1">
            <span className="p-ghost-num text-[26px] font-black italic leading-none -mb-0.5">
              01
            </span>
            <span className="text-[12px] font-black italic uppercase tracking-widest text-foreground">
              Trading Fundamentals
            </span>
          </div>
          <div className="flex flex-col gap-2">
            {phase1Tasks.map((task, i) => (
              <div
                key={task.id}
                className={`group p-4 sm:p-5 p-cut-sm border flex flex-col sm:flex-row sm:items-center gap-3.5 sm:gap-4 p-zine-hover ${
                  CHECKLIST_ROW_CHAOS[i % CHECKLIST_ROW_CHAOS.length]
                } ${
                  task.isDone
                    ? "bg-card/70 border-border"
                    : "bg-card border-border-strong"
                }`}
              >
                <div className="flex-1 flex items-start gap-3 min-w-0">
                  {task.isDone ? (
                    <IconCheckCircle className="w-5 h-5 text-emerald-500 shrink-0 mt-0.5" />
                  ) : (
                    <IconCircle className="w-5 h-5 text-muted-foreground shrink-0 mt-0.5" />
                  )}
                  <div className="flex flex-col min-w-0">
                    <div className="flex items-center gap-2">
                      <span className="font-mono text-[10px] text-muted-foreground">
                        {String(i + 1).padStart(2, "0")}
                      </span>
                      <span
                        className={`text-[13.5px] font-black uppercase tracking-wide ${
                          task.isDone
                            ? "text-muted-foreground line-through decoration-muted-foreground/50"
                            : "text-foreground"
                        }`}
                      >
                        {task.title}
                      </span>
                    </div>
                    <span className="text-[12.5px] text-muted-foreground mt-0.5 leading-relaxed">
                      {task.desc}
                    </span>
                  </div>
                </div>
                <div className="shrink-0 sm:ml-auto px-1">
                  {!task.isDone && task.action}
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Phase 2 List (Verified Trader / Fundamentals II) */}
        <div
          id="section-verified"
          className="flex flex-col gap-2.5 mt-1 scroll-mt-6"
        >
          <div className="flex flex-wrap items-center gap-2 px-1">
            <span className="p-ghost-num text-[26px] font-black italic leading-none -mb-0.5">
              02
            </span>
            <span className="text-[12px] font-black italic uppercase tracking-widest text-foreground">
              Verified Trader
            </span>
            {!profile && (
              <span className="p-skew bg-popover text-muted-foreground text-[9.5px] font-black uppercase px-2.5 py-0.5 border border-border-strong inline-flex items-center">
                <span className="p-unskew flex items-center gap-1">
                  <GiLockedFortress className="w-3 h-3" /> Login Required
                </span>
              </span>
            )}
          </div>
          <div
            className={`flex flex-col gap-2 transition-opacity ${
              !profile && !hasLogin ? "opacity-80" : ""
            }`}
          >
            {phase2Tasks.map((task, i) => (
              <div
                key={task.id}
                className={`group p-4 sm:p-5 p-cut-sm border flex flex-col sm:flex-row sm:items-center gap-3.5 sm:gap-4 p-zine-hover ${
                  CHECKLIST_ROW_CHAOS[(i + 1) % CHECKLIST_ROW_CHAOS.length]
                } ${
                  task.isDone
                    ? "bg-card/70 border-border"
                    : "bg-card border-border-strong"
                }`}
              >
                <div className="flex-1 flex items-start gap-3 min-w-0">
                  {task.isDone ? (
                    <IconCheckCircle className="w-5 h-5 text-emerald-500 shrink-0 mt-0.5" />
                  ) : (
                    <IconCircle className="w-5 h-5 text-muted-foreground shrink-0 mt-0.5" />
                  )}
                  <div className="flex flex-col min-w-0">
                    <div className="flex items-center gap-2">
                      <span className="font-mono text-[10px] text-muted-foreground">
                        {String(i + 1).padStart(2, "0")}
                      </span>
                      <span
                        className={`text-[13.5px] font-black uppercase tracking-wide ${
                          task.isDone
                            ? "text-muted-foreground line-through decoration-muted-foreground/50"
                            : "text-foreground"
                        }`}
                      >
                        {task.title}
                      </span>
                    </div>
                    <span className="text-[12.5px] text-muted-foreground mt-0.5 leading-relaxed">
                      {task.desc}
                    </span>
                  </div>
                </div>
                <div className="shrink-0 sm:ml-auto px-1">
                  {!task.isDone && task.action}
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
