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
            className="game-skew flex items-center gap-1.5 px-3 py-1.5 bg-popover hover:bg-muted border-2 border-border hover:border-primary/50 text-foreground text-[11px] font-black italic uppercase tracking-wider transition-colors cursor-pointer focus-visible:outline-none"
          >
            <span className="game-unskew flex items-center gap-1.5">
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
            className="game-skew flex items-center gap-1.5 px-3 py-1.5 bg-popover hover:bg-muted border-2 border-border hover:border-primary/50 text-foreground text-[11px] font-black italic uppercase tracking-wider transition-colors cursor-pointer focus-visible:outline-none"
          >
            <span className="game-unskew flex items-center gap-1.5">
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
            className="game-skew flex items-center gap-1.5 px-3 py-1.5 bg-popover hover:bg-muted border-2 border-border hover:border-primary/50 text-foreground text-[11px] font-black italic uppercase tracking-wider transition-colors cursor-pointer focus-visible:outline-none"
          >
            <span className="game-unskew flex items-center gap-1.5">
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
            className="game-skew flex items-center gap-1.5 px-3 py-1.5 bg-popover hover:bg-muted border-2 border-border hover:border-primary/50 text-foreground text-[11px] font-black italic uppercase tracking-wider transition-colors cursor-pointer focus-visible:outline-none"
          >
            <span className="game-unskew flex items-center gap-1.5">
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
            className="game-skew flex items-center gap-1.5 px-3 py-1.5 bg-popover hover:bg-muted border-2 border-border hover:border-primary/50 text-foreground text-[11px] font-black italic uppercase tracking-wider transition-colors cursor-pointer focus-visible:outline-none"
          >
            <span className="game-unskew flex items-center gap-1.5">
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
            className="game-skew game-sheen flex items-center gap-1.5 px-3.5 py-1.5 bg-primary hover:brightness-110 text-primary-foreground border border-primary text-[11px] font-black italic uppercase tracking-wider transition-[filter] cursor-pointer focus-visible:outline-none shadow-sm"
          >
            <span className="game-unskew flex items-center gap-1.5">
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
            className="game-skew game-sheen flex items-center gap-1.5 px-3.5 py-1.5 bg-[#5865F2] hover:brightness-110 text-white border-2 border-white/25 text-[11px] font-black italic uppercase tracking-wider transition-[filter] cursor-pointer focus-visible:outline-none shadow-sm"
          >
            <span className="game-unskew block">Login</span>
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
            className="game-skew flex items-center gap-1.5 px-3 py-1.5 bg-popover hover:bg-muted border-2 border-border hover:border-primary/50 text-foreground text-[11px] font-black italic uppercase tracking-wider transition-colors cursor-pointer focus-visible:outline-none"
          >
            <span className="game-unskew flex items-center gap-1.5">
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
            className="game-skew flex items-center gap-1.5 px-3 py-1.5 bg-popover hover:bg-muted border-2 border-border hover:border-primary/50 text-foreground text-[11px] font-black italic uppercase tracking-wider transition-colors cursor-pointer focus-visible:outline-none"
          >
            <span className="game-unskew flex items-center gap-1.5">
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
            className="game-skew flex items-center gap-1.5 px-3 py-1.5 bg-popover hover:bg-muted border-2 border-border hover:border-primary/50 text-foreground text-[11px] font-black italic uppercase tracking-wider transition-colors cursor-pointer focus-visible:outline-none"
          >
            <span className="game-unskew flex items-center gap-1.5">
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
    <div className="flex flex-col md:flex-row gap-8 max-w-6xl mx-auto pb-12 font-sans select-none animate-fade-in w-full">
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
      <nav className="hidden md:flex flex-col w-56 shrink-0 sticky top-0 self-start game-chamfer border-2 border-border bg-card p-4 shadow-sm">
        <div className="flex items-center gap-2.5 mb-4 pb-3 border-b-2 border-border text-foreground">
          <GiOpenBook className="w-5 h-5 text-primary" />
          <h2 className="text-[14px] font-black italic uppercase tracking-wider">
            Checklist
          </h2>
        </div>
        <div className="flex flex-col gap-2">
          <button
            type="button"
            onClick={() => scrollToSection("fundamentals")}
            className={`game-skew ${activeSection === "fundamentals" ? "game-sheen" : ""} text-left px-3.5 py-2 border-2 text-[12px] font-black italic uppercase tracking-wider transition-colors focus-visible:outline-none cursor-pointer ${
              activeSection === "fundamentals"
                ? "bg-primary text-primary-foreground border-primary"
                : "bg-popover/60 border-border text-muted-foreground hover:text-foreground hover:border-primary/50"
            }`}
          >
            <span className="game-unskew block">Fundamentals</span>
          </button>
          <button
            type="button"
            onClick={() => scrollToSection("verified")}
            className={`game-skew ${activeSection === "verified" ? "game-sheen" : ""} text-left px-3.5 py-2 border-2 text-[12px] font-black italic uppercase tracking-wider transition-colors focus-visible:outline-none cursor-pointer ${
              activeSection === "verified"
                ? "bg-primary text-primary-foreground border-primary"
                : "bg-popover/60 border-border text-muted-foreground hover:text-foreground hover:border-primary/50"
            }`}
          >
            <span className="game-unskew block">Verified Trader</span>
          </button>
        </div>
      </nav>

      {/* MAIN CHECKLIST CONTENT CONTAINER */}
      <div className="flex-1 flex flex-col gap-6 min-w-0">
        {/* Header & Progress */}
        <div className="game-chamfer border-2 border-border bg-card overflow-hidden shadow-md">
          <div className="game-header-bar relative overflow-hidden px-5 py-3.5 border-b-2 border-border flex flex-col md:flex-row md:items-center justify-between gap-3">
            <div className="absolute inset-0 game-halftone pointer-events-none opacity-40" />
            <h2 className="relative z-10 text-xl md:text-2xl font-black italic uppercase tracking-wider text-white game-text-outline">
              Academy Checklist
            </h2>
            <div className="relative z-10 flex items-center gap-3 w-full md:w-64 shrink-0">
              <span className="text-[11px] font-black italic uppercase tracking-wider text-white/90">
                Progress
              </span>
              <div className="flex-1 h-3 bg-black/40 border-2 border-white/25 game-chamfer-sm overflow-hidden">
                <div
                  className="h-full w-full bg-[#23a559] origin-left transition-transform duration-700 ease-out"
                  style={{ transform: `scaleX(${progressPct / 100})` }}
                />
              </div>
              <span className="font-mono text-xs font-black text-white tabular-nums">
                {completedTasks}/{totalTasks}
              </span>
            </div>
          </div>
          <div className="px-5 py-3 bg-popover/40">
            <p className="text-muted-foreground text-[13.5px] font-medium">
              Try each tool below to learn the ropes and unlock your Trader License.
            </p>
          </div>
        </div>

        {/* Aqua Coaching Banner */}
        <div className="bg-card border border-border rounded-[8px] p-4 flex items-start gap-4 shadow-sm">
          <img
            src={AQUA_AVATAR_URL}
            alt="Goddess Aqua"
            referrerPolicy="no-referrer"
            className="w-12 h-12 game-chamfer-sm border-2 border-border object-cover object-top shrink-0 bg-muted"
          />
          <div className="flex flex-col gap-1">
            <span className="text-[12px] font-black italic uppercase tracking-wider text-foreground">
              Goddess Aqua
            </span>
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
          <div className="bg-card border border-[#23a559]/50 rounded-[8px] p-4 flex items-center justify-between shadow-sm">
            <div className="flex items-center gap-3">
              <div className="w-8 h-8 game-chamfer-sm bg-[#23a559]/20 flex items-center justify-center border-2 border-[#23a559]/40">
                <GiShieldEchoes className="w-4 h-4 text-[#23a559]" />
              </div>
              <span className="text-[14px] font-black italic uppercase tracking-wide text-foreground">
                Fundamentals Completed
              </span>
            </div>
            <button
              type="button"
              onClick={() => {
                triggerHaptic("light");
                setShowCertificate(true);
              }}
              className="game-skew game-sheen px-3.5 py-1.5 bg-[#23a559] text-white border-2 border-white/25 text-[11px] font-black italic uppercase tracking-wider cursor-pointer"
            >
              <span className="game-unskew block">View Certificate</span>
            </button>
          </div>
        )}

        {/* Phase 1 List (Fundamentals I) */}
        <div
          id="section-fundamentals"
          className="flex flex-col gap-3 scroll-mt-6"
        >
          <span className="text-[12px] font-black italic uppercase tracking-widest text-foreground pl-1">
            I. Trading Fundamentals
          </span>
          <div className="border-2 border-border game-chamfer bg-card overflow-hidden shadow-sm flex flex-col">
            {phase1Tasks.map((task, i) => (
              <div
                key={task.id}
                className={`group p-4 md:p-5 flex flex-col sm:flex-row sm:items-center gap-4 transition-colors duration-200 hover:bg-muted/30 ${
                  i !== phase1Tasks.length - 1 ? "border-b-2 border-border" : ""
                } ${task.isDone ? "bg-muted/25 opacity-75" : ""}`}
              >
                <div className="flex-1 flex items-start gap-3.5">
                  {task.isDone ? (
                    <IconCheckCircle className="w-5 h-5 text-[#23a559] shrink-0" />
                  ) : (
                    <IconCircle className="w-5 h-5 text-muted-foreground shrink-0" />
                  )}
                  <div className="flex flex-col">
                    <span
                      className={`text-[14px] font-black italic uppercase tracking-wide ${
                        task.isDone
                          ? "text-foreground/80 line-through decoration-foreground/30"
                          : "text-foreground"
                      }`}
                    >
                      {task.title}
                    </span>
                    <span className="text-[13px] text-muted-foreground mt-0.5 leading-relaxed">
                      {task.desc}
                    </span>
                  </div>
                </div>
                <div className="shrink-0 sm:ml-auto">
                  {!task.isDone && task.action}
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Phase 2 List (Verified Trader / Fundamentals II) */}
        <div
          id="section-verified"
          className="flex flex-col gap-3 mt-2 scroll-mt-6"
        >
          <div className="flex items-center gap-2 pl-1">
            <span className="text-[12px] font-black italic uppercase tracking-widest text-foreground">
              II. Verified Trader
            </span>
            {!profile && (
              <span className="game-skew bg-muted text-muted-foreground text-[10px] font-black italic uppercase px-2.5 py-0.5 border-2 border-border flex items-center gap-1 shadow-sm">
                <span className="game-unskew flex items-center gap-1">
                  <GiLockedFortress className="w-3 h-3" /> Login Required
                </span>
              </span>
            )}
          </div>
          <div
            className={`border-2 border-border game-chamfer bg-card overflow-hidden shadow-sm flex flex-col transition-opacity ${
              !profile && !hasLogin ? "opacity-55 pointer-events-none" : ""
            }`}
          >
            {phase2Tasks.map((task, i) => (
              <div
                key={task.id}
                className={`group p-4 md:p-5 flex flex-col sm:flex-row sm:items-center gap-4 transition-colors duration-200 hover:bg-muted/30 ${
                  i !== phase2Tasks.length - 1 ? "border-b-2 border-border" : ""
                } ${task.isDone ? "bg-muted/25 opacity-75" : ""}`}
              >
                <div className="flex-1 flex items-start gap-3.5">
                  {task.isDone ? (
                    <IconCheckCircle className="w-5 h-5 text-[#23a559] shrink-0" />
                  ) : (
                    <IconCircle className="w-5 h-5 text-muted-foreground shrink-0" />
                  )}
                  <div className="flex flex-col">
                    <span
                      className={`text-[14px] font-black italic uppercase tracking-wide ${
                        task.isDone
                          ? "text-foreground/80 line-through decoration-foreground/30"
                          : "text-foreground"
                      }`}
                    >
                      {task.title}
                    </span>
                    <span className="text-[13px] text-muted-foreground mt-0.5 leading-relaxed">
                      {task.desc}
                    </span>
                  </div>
                </div>
                <div className="shrink-0 sm:ml-auto pointer-events-auto">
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
