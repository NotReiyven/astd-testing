import React, { useState, useEffect, useRef, useCallback } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { X, ChevronLeft, ArrowUpRight, Minus } from "lucide-react";
import { GuideType } from "../../../hooks/useGuideSystem";
import { triggerHaptic, getUnitAssetUrl } from "../../../data/helpers";
import { BRANDING } from "../../../data/constants";
import { BrandLogo } from "../shared/BrandLogo";
import {
  usePrefersReducedMotion,
  MOTION_EASING_ARRAY,
} from "../../../lib/motionTokens";

export type { GuideType };

type SpeakerId =
  | "aqua"
  | "wiz"
  | "frieren"
  | "revy"
  | "ryuk"
  | "goblin"
  | "firezio";

interface SpeakerMeta {
  name: string;
  tag: string;
  avatar: string;
  initials: string;
  accent: string;
}

const SPEAKERS: Record<SpeakerId, SpeakerMeta> = {
  aqua: {
    name: "Aqua",
    tag: "Axis Guide",
    avatar: BRANDING.GUIDE_AVATAR,
    initials: "AQ",
    accent: "#38bdf8",
  },
  wiz: {
    name: "Wiz",
    tag: "Shopkeeper",
    avatar: getUnitAssetUrl("ice-witch") || "/units/ice-witch.webp",
    initials: "WZ",
    accent: "#c084fc",
  },
  frieren: {
    name: "Frieren",
    tag: "Time Mage",
    avatar: getUnitAssetUrl("slayer-mage") || "/units/slayer-mage.webp",
    initials: "FR",
    accent: "#e2e8f0",
  },
  revy: {
    name: "Revy",
    tag: "Trade Board",
    avatar: getUnitAssetUrl("two-hands") || "/units/two-hands.webp",
    initials: "RV",
    accent: "#f87171",
  },
  ryuk: {
    name: "Ryuk",
    tag: "Observer",
    avatar: getUnitAssetUrl("death") || "/units/death.webp",
    initials: "RK",
    accent: "#fbbf24",
  },
  goblin: {
    name: "Goblin Slayer",
    tag: "Tag Check",
    avatar: getUnitAssetUrl("beardcutter") || "/units/beardcutter.webp",
    initials: "GS",
    accent: "#a1a1aa",
  },
  firezio: {
    name: "Fire Zio",
    tag: "Site Dev",
    avatar: BRANDING.MASCOT_AVATAR,
    initials: "FZ",
    accent: "#fb923c",
  },
};

interface BanterOption {
  label: string;
  speaker: SpeakerId;
  reply: string;
}

interface GuideStep {
  speaker: SpeakerId;
  title: string;
  body: string;
  actionLabel?: string;
  actionChannel?: string;
  actionEvent?: string;
  banter: BanterOption[];
}

// Distinct comic polygon clip-paths (true non-rectangular Persona shapes)
const BUBBLE_POLY = "polygon(1.5% 5%, 99% 0%, 98% 93%, 2.5% 100%)";
const BUST_POLY = "polygon(10% 0%, 100% 5%, 89% 100%, 0% 93%)";
const SHARD_POLYS = [
  "polygon(14px 0%, 100% 2%, calc(100% - 10px) 100%, 0% 94%)",
  "polygon(10px 4%, 100% 0%, calc(100% - 14px) 96%, 0% 100%)",
  "polygon(16px 0%, calc(100% - 4px) 6%, calc(100% - 12px) 100%, 2px 95%)",
];
const SHARD_TILTS = [
  "-rotate-[1.6deg] mr-0",
  "rotate-[1.1deg] mr-3",
  "-rotate-[1.2deg] mr-1",
];
const NEXT_ARROW_POLY =
  "polygon(0% 0%, 84% 0%, 100% 50%, 84% 100%, 0% 100%, 10% 50%)";

const GUEST_STEPS: GuideStep[] = [
  {
    speaker: "aqua",
    title: "Watch the Tags First!",
    body: "Listen up, Kazuma! Okay, fine, whoever you are! Don't stare at a big value number and hit Accept right away. Always check the tag, Rarity, and Liquidity first. A pricey unit marked !!Dropping!! or !!Inflated!! is a total trap!",
    actionLabel: "Value List",
    actionChannel: "value-list",
    banter: [
      {
        label: "What's Liquidity?",
        speaker: "wiz",
        reply:
          "Oh, I know this! ^^High Liquidity^^ sells fast like... well, unlike my magic shop! Low Liquidity waits around for one very patient buyer.",
      },
      {
        label: "Axel rock scam?",
        speaker: "aqua",
        reply:
          "!!WAAAAAH!! That merchant swore it was a blessed dragon stone! Zero demand, totally !!Inflated!! That's why I check tags now, okay?!",
      },
      {
        label: "OBT vs UNOB?",
        speaker: "goblin",
        reply:
          "^^OBT^^ means still obtainable. !!UNOB!! means gone. Trading only. Always check.",
      },
    ],
  },
  {
    speaker: "aqua",
    title: "Let the Analyzer Count",
    body: "Tap any unit card to toss it into **You Give** or **You Get**. The verdict bar at the top tells you right away if it's fair, a win, or an overpay. Way better than counting Eris coins on your fingers!",
    actionLabel: "Open Analyzer",
    actionEvent: "open-analyzer",
    banter: [
      {
        label: "Smart Parser?",
        speaker: "firezio",
        reply:
          "She splashed water on my keyboard. Hit the ^^Wand^^ button inside the Analyzer and paste messy Discord text. It fills both sides for you.",
      },
      {
        label: "ST Flip / LT Hold?",
        speaker: "aqua",
        reply:
          "Tucked away so things stay clean! Unlike Eris, we don't pad numbers! Toggle them back on inside Analyzer Display Settings anytime.",
      },
      {
        label: "8 smalls for 1 big?",
        speaker: "ryuk",
        reply:
          "Heh, humans love shiny piles. Without a juicy ^^overpay^^, trading one S-tier unit for eight slow benchwarmers is swapping an apple for crumbs.",
      },
    ],
  },
  {
    speaker: "frieren",
    title: "Read History First",
    body: "Open any unit card and tap **History**. The ^^Quick Read^^ bar sums up whether it rose, dipped, or held flat, plus its Peak and Low. Even ten years in a market means nothing if you skip the chart.",
    actionLabel: "Value List",
    actionChannel: "value-list",
    banter: [
      {
        label: "Owner's Choice?",
        speaker: "aqua",
        reply:
          "Too few copies exist for one fixed price! ^^O/C^^ means the holder picks the price. Basically me refusing to trade my vintage bubbly!",
      },
      {
        label: "Rarity scale?",
        speaker: "goblin",
        reply:
          "0 to 20. Higher means fewer copies exist. 18 to 20 is genuinely scarce.",
      },
      {
        label: "Hold rising units?",
        speaker: "frieren",
        reply:
          "Not forever. Hype fades quickly. Check if it looks ^^steady^^ or spiked overnight, and tap **Find Ads** for real offers.",
      },
    ],
  },
  {
    speaker: "revy",
    title: "Trading Ads & Tags",
    body: "Ready to deal? Hit the Trading Board. Build ads straight inside **Post Ad**, slap ^^P^^, ^^M^^, or ^^R^^ on copies so nobody gets burned, and filter by **Offering** or **Looking For**.",
    actionLabel: "Trading Ads",
    actionChannel: "trading-ads",
    banter: [
      {
        label: "P / M / R tags?",
        speaker: "revy",
        reply:
          "^^P^^ is Pure Lv. 1. ^^M^^ is Max level. ^^R^^ is Random mid-level. Tag it right so nobody wastes time canceling in trade window.",
      },
      {
        label: "Search by anime?",
        speaker: "aqua",
        reply:
          "Yep! Even if you butcher the spelling like Kazuma reading a quest board, anime names and nicknames work on both lists!",
      },
      {
        label: "Need an account?",
        speaker: "wiz",
        reply:
          "Nope! Browse values and use the Analyzer as a guest. Discord sign-in unlocks ads, your Vault, Wishlist, and Trade Journal.",
      },
    ],
  },
];

const AUTH_STEPS: GuideStep[] = [
  {
    speaker: "aqua",
    title: "Vault & Trade Finder",
    body: "Ooh, look who signed in! Track your units in **My Vault**, then pop open ^^Trade Finder^^ whenever you want realistic upgrade, even swap, or split ideas built from your unlocked stock.",
    actionLabel: "My Vault",
    actionChannel: "inventory",
    banter: [
      {
        label: "Why lock units?",
        speaker: "goblin",
        reply:
          "Keeps them safe. Locked units are skipped by clears, Showcases, and Trade Finder.",
      },
      {
        label: "Wishlist perks?",
        speaker: "wiz",
        reply:
          "Star units you want! Trade Finder prioritizes them, and the Recap flags whenever their price or tag changes.",
      },
      {
        label: "Safe from theft?",
        speaker: "aqua",
        reply:
          "!!NO!! It only tracks what you list, not your Roblox account! I lost Kazuma's money once, okay twice, but your units are safe!",
      },
    ],
  },
  {
    speaker: "revy",
    title: "Post Clean Ads",
    body: "Click **Post Ad** to pick units directly or pull from your Vault. Add ^^P / M / R^^ level tags, and clear old listings once they close so your slots stay free.",
    actionLabel: "Trading Ads",
    actionChannel: "trading-ads",
    banter: [
      {
        label: "Ad limit?",
        speaker: "revy",
        reply:
          "3 live ads at a time for regular accounts. Clear the dead ones and you're good.",
      },
      {
        label: "Best format?",
        speaker: "firezio",
        reply:
          "**Specific Trade** when you know what you want, **Taking Offers** when flexible, and **Vault Showcase** for your top 10 unlocked units.",
      },
    ],
  },
  {
    speaker: "frieren",
    title: "Log Every Flip",
    body: "Hit the scroll button in the Analyzer to save trades into your **Profile Journal**. Mark outcomes Win, Fair, or Loss and keep short notes. Memory fades faster than people think.",
    actionLabel: "My Profile",
    actionChannel: "profile",
    banter: [
      {
        label: "Is it private?",
        speaker: "aqua",
        reply:
          "Starts private! Flip it public inside your Profile when you want to flex your best flips!",
      },
      {
        label: "Syncs on phone?",
        speaker: "firezio",
        reply:
          "Yes. Vault, Wishlist, loadouts, slang notes, and Journal follow your Discord account on every device.",
      },
    ],
  },
];

export function AquaGuideOverlay({
  guideState,
  onNext,
  onPrev,
  onEndGuide,
  isAnalyzerOpen = false,
}: {
  guideState: { type: GuideType; step: number };
  onNext: (maxSteps: number) => void;
  onPrev: () => void;
  onEndGuide: () => void;
  isAnalyzerOpen?: boolean;
}) {
  const [displayedText, setDisplayedText] = useState("");
  const [isTyping, setIsTyping] = useState(false);
  const [isMinimized, setIsMinimized] = useState(false);
  const [activeBanterIdx, setActiveBanterIdx] = useState<number | null>(null);
  const [failedAvatars, setFailedAvatars] = useState<Record<string, boolean>>({});
  const reducedMotion = usePrefersReducedMotion();

  const fullTextRef = useRef("");
  const typingIntervalRef = useRef<ReturnType<typeof setInterval> | null>(null);

  const startTypewriter = useCallback(
    (text: string) => {
      fullTextRef.current = text;
      if (typingIntervalRef.current) clearInterval(typingIntervalRef.current);

      if (reducedMotion) {
        setDisplayedText(text);
        setIsTyping(false);
        return;
      }

      setDisplayedText("");
      setIsTyping(true);

      let i = 0;
      typingIntervalRef.current = setInterval(() => {
        i += 2;
        if (i >= text.length) {
          setDisplayedText(text);
          if (typingIntervalRef.current) clearInterval(typingIntervalRef.current);
          setIsTyping(false);
        } else {
          setDisplayedText(text.substring(0, i));
        }
      }, 15);
    },
    [reducedMotion]
  );

  useEffect(() => {
    setIsMinimized(false);
    setActiveBanterIdx(null);
  }, [guideState.type, guideState.step]);

  useEffect(() => {
    if (!guideState.type || guideState.step === 0) return;

    const steps = guideState.type === "guest_tour" ? GUEST_STEPS : AUTH_STEPS;
    const stepObj = steps[guideState.step - 1] || steps[0];
    const textToType =
      activeBanterIdx !== null && stepObj.banter?.[activeBanterIdx]
        ? stepObj.banter[activeBanterIdx].reply
        : stepObj.body || "";

    startTypewriter(textToType);

    return () => {
      if (typingIntervalRef.current) clearInterval(typingIntervalRef.current);
    };
  }, [guideState.type, guideState.step, activeBanterIdx, startTypewriter]);

  useEffect(() => {
    if (!guideState.type || guideState.step === 0) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        onEndGuide();
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [guideState.type, guideState.step, onEndGuide]);

  if (
    !guideState.type ||
    (guideState.type !== "guest_tour" && guideState.type !== "auth_tour")
  ) {
    return null;
  }

  const steps = guideState.type === "guest_tour" ? GUEST_STEPS : AUTH_STEPS;
  const currentStepData = steps[guideState.step - 1] || steps[0];
  const totalSteps = steps.length;
  const isLastStep = guideState.step >= totalSteps;

  const activeSpeakerId: SpeakerId =
    activeBanterIdx !== null && currentStepData.banter?.[activeBanterIdx]
      ? currentStepData.banter[activeBanterIdx].speaker
      : currentStepData.speaker;
  const speaker = SPEAKERS[activeSpeakerId];
  const isCameo = activeSpeakerId !== "aqua";

  const handleSkipTyping = () => {
    if (isTyping) {
      if (typingIntervalRef.current) clearInterval(typingIntervalRef.current);
      setDisplayedText(fullTextRef.current);
      setIsTyping(false);
    }
  };

  const handleAction = (e: React.MouseEvent) => {
    e.stopPropagation();
    triggerHaptic("light");
    if (currentStepData.actionChannel) {
      window.document.dispatchEvent(
        new CustomEvent("navigate", { detail: currentStepData.actionChannel })
      );
    } else if (currentStepData.actionEvent) {
      window.dispatchEvent(new Event(currentStepData.actionEvent));
    }
  };

  const handleNext = (e: React.MouseEvent) => {
    e.stopPropagation();
    triggerHaptic("light");
    onNext(totalSteps);
  };

  const handlePrev = (e: React.MouseEvent) => {
    e.stopPropagation();
    triggerHaptic("light");
    onPrev();
  };

  const handleDismiss = (e: React.MouseEvent) => {
    e.stopPropagation();
    triggerHaptic("light");
    onEndGuide();
  };

  const renderDialogue = (text?: string) => {
    const parts = (text || "").split(/(!!.*?!!|\^\^.*?\^\^|\*\*.*?\*\*)/g);
    return parts.map((part, idx) => {
      if (part.startsWith("!!") && part.endsWith("!!")) {
        return (
          <strong key={idx} className="text-destructive font-black italic">
            {part.slice(2, -2)}
          </strong>
        );
      }
      if (part.startsWith("^^") && part.endsWith("^^")) {
        return (
          <strong key={idx} className="text-[#fbbf24] font-black">
            {part.slice(2, -2)}
          </strong>
        );
      }
      if (part.startsWith("**") && part.endsWith("**")) {
        return (
          <strong key={idx} className="text-foreground font-black">
            {part.slice(2, -2)}
          </strong>
        );
      }
      return <span key={idx}>{part}</span>;
    });
  };

  const renderPortrait = (id: SpeakerId, className: string) => {
    const meta = SPEAKERS[id];
    if (failedAvatars[id]) {
      return (
        <span className="w-full h-full flex items-center justify-center font-mono text-xs font-black text-foreground">
          {meta.initials}
        </span>
      );
    }
    return (
      <img
        src={meta.avatar}
        alt={meta.name}
        onError={() => setFailedAvatars((prev) => ({ ...prev, [id]: true }))}
        className={className}
      />
    );
  };

  const mobilePosClass = isAnalyzerOpen ? "bottom-[96px]" : "bottom-[86px]";

  return (
    <aside
      aria-label="Character Quick Tour"
      className={`fixed ${mobilePosClass} md:bottom-6 right-3 md:right-6 xl:right-[var(--aqua-right-xl,24px)] z-[100010] w-[calc(100vw-24px)] sm:w-[465px] max-w-[465px] transition-[right] duration-200 pointer-events-none font-sans`}
      style={
        isAnalyzerOpen
          ? ({
              "--aqua-right-xl": "calc(var(--analyzer-width, 360px) + 24px)",
            } as React.CSSProperties)
          : undefined
      }
    >
      <AnimatePresence mode="wait">
        {isMinimized ? (
          <motion.div
            key="guide-minimized"
            initial={reducedMotion ? { opacity: 0 } : { opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={reducedMotion ? { opacity: 0 } : { opacity: 0, y: 8 }}
            transition={{ duration: 0.14 }}
            className="pointer-events-auto flex items-center justify-end gap-3"
          >
            <button
              type="button"
              onClick={() => {
                triggerHaptic("light");
                setIsMinimized(false);
              }}
              className="relative flex items-center gap-2.5 pl-1.5 pr-4 py-1.5 bg-foreground text-background cursor-pointer hover:-translate-y-0.5 transition-transform shadow-[4px_4px_0_rgba(0,0,0,0.85)]"
              style={{
                clipPath:
                  "polygon(10px 0%, 100% 3%, calc(100% - 10px) 100%, 0% 96%)",
              }}
            >
              <span
                className="relative w-8 h-8 bg-muted overflow-hidden shrink-0"
                style={{ clipPath: BUST_POLY }}
              >
                {renderPortrait(
                  activeSpeakerId,
                  "w-full h-full object-cover object-top"
                )}
              </span>
              <span className="flex flex-col text-left leading-none">
                <span className="text-[11.5px] font-black italic uppercase tracking-tight">
                  {speaker.name}
                </span>
                <span className="font-mono text-[9px] opacity-75 mt-0.5">
                  {guideState.step}/{totalSteps} · Resume
                </span>
              </span>
            </button>
            <button
              type="button"
              onClick={handleDismiss}
              aria-label="End Tour"
              className="game-diamond w-7 h-7 bg-[#b91c1c] hover:bg-[#dc2626] border border-[#fca5a5]/70 text-white flex items-center justify-center shrink-0 cursor-pointer shadow-lg"
            >
              <X className="w-3.5 h-3.5 game-undiamond" />
            </button>
          </motion.div>
        ) : (
          <motion.div
            key="guide-expanded"
            initial={reducedMotion ? { opacity: 0 } : { opacity: 0, y: 14 }}
            animate={{ opacity: 1, y: 0 }}
            exit={reducedMotion ? { opacity: 0 } : { opacity: 0, y: 10 }}
            transition={{
              duration: reducedMotion ? 0.01 : 0.18,
              ease: MOTION_EASING_ARRAY.easeOut,
            }}
            className="flex flex-col gap-2 pointer-events-none"
          >
            {/* 1. DEDICATED TOP ROW: Cut-out Portrait + Name Ribbon + Spaced Controls (ZERO text overlap!) */}
            <div className="flex items-end justify-between gap-2 px-1 pointer-events-auto">
              <div className="flex items-end gap-2 min-w-0">
                <AnimatePresence mode="wait">
                  <motion.div
                    key={activeSpeakerId}
                    initial={
                      reducedMotion
                        ? { opacity: 0 }
                        : { opacity: 0, y: 8, rotate: -10, scale: 0.9 }
                    }
                    animate={{ opacity: 1, y: 0, rotate: -4, scale: 1 }}
                    exit={
                      reducedMotion
                        ? { opacity: 0 }
                        : { opacity: 0, y: 4, rotate: 5, scale: 0.92 }
                    }
                    transition={{
                      duration: 0.18,
                      ease: MOTION_EASING_ARRAY.easeOut,
                    }}
                    className="relative shrink-0 drop-shadow-[4px_5px_0_rgba(0,0,0,0.88)]"
                  >
                    {/* Speaker-colored comic cutout frame */}
                    <div
                      className="p-[4px]"
                      style={{
                        backgroundColor: speaker.accent,
                        clipPath: BUST_POLY,
                      }}
                    >
                      <div
                        className="w-[74px] h-[74px] sm:w-[86px] sm:h-[86px] bg-card overflow-hidden"
                        style={{ clipPath: BUST_POLY }}
                      >
                        {renderPortrait(
                          activeSpeakerId,
                          "w-full h-full object-cover object-top"
                        )}
                      </div>
                    </div>
                  </motion.div>
                </AnimatePresence>

                <div className="flex flex-col items-start gap-1.5 pb-1 min-w-0">
                  {/* Skewed Nameplate */}
                  <motion.div
                    key={`name-${activeSpeakerId}`}
                    initial={reducedMotion ? false : { x: -6, opacity: 0 }}
                    animate={{ x: 0, opacity: 1 }}
                    transition={{ duration: 0.14 }}
                    className="bg-foreground text-background px-4 py-1.5 shadow-[4px_4px_0_rgba(0,0,0,0.9)]"
                    style={{
                      clipPath:
                        "polygon(10px 0%, 100% 0%, calc(100% - 10px) 100%, 0% 100%)",
                    }}
                  >
                    <div className="flex items-center gap-2 leading-none whitespace-nowrap">
                      <span
                        className="w-2.5 h-2.5 rotate-45 shrink-0"
                        style={{ backgroundColor: speaker.accent }}
                      />
                      <span className="text-[15px] sm:text-[16px] font-black italic uppercase tracking-tight">
                        {speaker.name}
                      </span>
                      <span className="font-mono text-[10px] uppercase tracking-wider opacity-75">
                        {isCameo ? `Cameo` : speaker.tag}
                      </span>
                    </div>
                  </motion.div>

                  {/* Step Diamonds */}
                  <div
                    className="flex items-center gap-2 pl-2"
                    aria-label={`Step ${guideState.step} of ${totalSteps}`}
                  >
                    {Array.from({ length: totalSteps }).map((_, i) => (
                      <span
                        key={i}
                        className={`w-2.5 h-2.5 rotate-45 border-2 transition-colors ${
                          i + 1 === guideState.step
                            ? "bg-foreground border-foreground"
                            : i + 1 < guideState.step
                            ? "bg-foreground/50 border-foreground/50"
                            : "bg-black/70 border-foreground/45"
                        }`}
                      />
                    ))}
                  </div>
                </div>
              </div>

              {/* Generously Spaced Controls */}
              <div className="flex items-center gap-3.5 pb-2 pr-1 shrink-0">
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    triggerHaptic("light");
                    setIsMinimized(true);
                  }}
                  title="Minimize"
                  aria-label="Minimize tour"
                  className="p-skew w-8 h-8 bg-card hover:bg-foreground hover:text-background border-2 border-foreground/80 hover:border-foreground text-foreground flex items-center justify-center cursor-pointer transition-colors shadow-[3px_3px_0_rgba(0,0,0,0.85)]"
                >
                  <Minus className="w-4 h-4 p-unskew" />
                </button>
                <button
                  type="button"
                  onClick={handleDismiss}
                  title="End Tour"
                  aria-label="End Tour"
                  className="game-diamond w-8 h-8 bg-[#b91c1c] hover:bg-[#dc2626] border-2 border-[#fca5a5]/85 text-white flex items-center justify-center cursor-pointer shadow-[3px_3px_0_rgba(0,0,0,0.85)] active:scale-90 transition-transform"
                >
                  <X className="w-4 h-4 game-undiamond" />
                </button>
              </div>
            </div>

            {/* 2. NON-RECTANGULAR TRAPEZOID SPEECH BUBBLE with Comic Tail */}
            <div className="relative pointer-events-auto">
              {/* Comic pointer tail connecting straight up to the portrait */}
              <div
                aria-hidden="true"
                className="absolute -top-3.5 left-9 w-8 h-5 z-20 pointer-events-none"
                style={{
                  backgroundColor: speaker.accent,
                  clipPath: "polygon(25% 0%, 100% 100%, 0% 100%)",
                }}
              />
              <div
                aria-hidden="true"
                className="absolute -top-[7px] left-[40px] w-5 h-3.5 z-30 bg-[#0b0b0d] pointer-events-none"
                style={{
                  clipPath: "polygon(25% 0%, 100% 100%, 0% 100%)",
                }}
              />

              {/* Outer Comic Shadow + Thick Bordered Polygon */}
              <div className="drop-shadow-[6px_7px_0_rgba(0,0,0,0.95)]">
                <div
                  className="p-[4px] transition-colors duration-200"
                  style={{
                    backgroundColor: speaker.accent,
                    clipPath: BUBBLE_POLY,
                  }}
                  onClick={handleSkipTyping}
                >
                  <div
                    className="relative bg-[#0b0b0d] px-7 sm:px-8 pt-6 pb-6 overflow-hidden"
                    style={{ clipPath: BUBBLE_POLY }}
                  >
                    <BrandLogo className="pointer-events-none absolute -right-8 -bottom-10 w-36 h-36 text-white/[0.05] -rotate-[18deg]" />

                    <div className="relative z-10 flex flex-col gap-2.5">
                      <div className="flex items-center justify-between gap-2">
                        <h4 className="text-[16px] sm:text-[17px] font-black italic uppercase tracking-tight text-white leading-tight">
                          {currentStepData.title}
                        </h4>
                        {activeBanterIdx !== null && (
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              triggerHaptic("light");
                              setActiveBanterIdx(null);
                            }}
                            className="font-mono text-[10.5px] font-black uppercase tracking-wider text-white/85 hover:text-white underline underline-offset-2 shrink-0 cursor-pointer"
                          >
                            Back
                          </button>
                        )}
                      </div>

                      <p className="text-[14px] sm:text-[14.5px] text-white/95 leading-[1.6] min-h-[64px]">
                        {renderDialogue(displayedText)}
                        {isTyping && (
                          <span
                            className="inline-block w-2 h-4 ml-1 align-middle"
                            style={{ backgroundColor: speaker.accent }}
                          />
                        )}
                      </p>
                    </div>
                  </div>
                </div>
              </div>
            </div>

            {/* 3. FREE-FLOATING JAGGED COMIC CHOICE SHARDS (OUTSIDE the bubble!) */}
            <div className="flex flex-col items-end gap-2 px-1 pt-1 pointer-events-auto">
              {currentStepData.banter.map((b, idx) => {
                const isSelected = activeBanterIdx === idx;
                const cameoMeta = SPEAKERS[b.speaker];
                const poly = SHARD_POLYS[idx % SHARD_POLYS.length];
                const tilt = SHARD_TILTS[idx % SHARD_TILTS.length];
                return (
                  <button
                    key={idx}
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      triggerHaptic("light");
                      setActiveBanterIdx(isSelected ? null : idx);
                    }}
                    className={`group w-fit max-w-[96%] transition-transform duration-150 hover:scale-[1.03] hover:rotate-0 active:scale-95 cursor-pointer drop-shadow-[4px_4px_0_rgba(0,0,0,0.95)] ${tilt}`}
                  >
                    <div
                      className="p-[2.5px]"
                      style={{
                        backgroundColor: isSelected
                          ? "#ffffff"
                          : cameoMeta.accent,
                        clipPath: poly,
                      }}
                    >
                      <div
                        className={`px-5 py-2 flex items-center gap-2.5 transition-colors ${
                          isSelected
                            ? "bg-white text-black"
                            : "bg-[#111114] text-white group-hover:bg-white group-hover:text-black"
                        }`}
                        style={{ clipPath: poly }}
                      >
                        <span
                          className="relative w-6 h-6 rounded-full overflow-hidden shrink-0 border border-white/25 bg-muted"
                          aria-hidden="true"
                        >
                          {renderPortrait(
                            b.speaker,
                            "w-full h-full object-cover object-top"
                          )}
                        </span>
                        <span className="text-[12.5px] sm:text-[13px] font-black italic tracking-tight whitespace-nowrap">
                          {b.label}
                        </span>
                        <span className="font-mono text-[11px] font-black opacity-75">
                          {isSelected ? "×" : "▸"}
                        </span>
                      </div>
                    </div>
                  </button>
                );
              })}
            </div>

            {/* 4. FLOATING NAVIGATION & CHEVRON BLADE */}
            <div className="flex items-center justify-end gap-2.5 px-1 pt-1 pointer-events-auto">
              <button
                type="button"
                onClick={handlePrev}
                disabled={guideState.step <= 1}
                aria-label="Previous step"
                className="p-skew w-9 h-9 bg-[#111114] border-2 border-foreground/80 text-white hover:bg-white hover:text-black disabled:opacity-25 cursor-pointer shadow-[3px_3px_0_rgba(0,0,0,0.9)] flex items-center justify-center"
              >
                <span className="p-unskew flex items-center">
                  <ChevronLeft className="w-4 h-4" />
                </span>
              </button>

              {currentStepData.actionLabel && (
                <button
                  type="button"
                  onClick={handleAction}
                  className="p-skew px-4 py-2 bg-[#111114] hover:bg-white hover:text-black border-2 border-foreground/80 text-white text-[11.5px] font-black italic uppercase tracking-wider cursor-pointer transition-colors shadow-[3px_3px_0_rgba(0,0,0,0.9)]"
                >
                  <span className="p-unskew flex items-center gap-1.5 whitespace-nowrap">
                    <span>{currentStepData.actionLabel}</span>
                    <ArrowUpRight className="w-3.5 h-3.5" />
                  </span>
                </button>
              )}

              <button
                type="button"
                onClick={handleNext}
                className="pl-6 pr-8 py-2 bg-white hover:bg-[#fbbf24] text-black text-[12.5px] font-black italic uppercase tracking-wider cursor-pointer transition-colors drop-shadow-[4px_4px_0_rgba(0,0,0,0.95)] active:scale-95"
                style={{ clipPath: NEXT_ARROW_POLY }}
              >
                {isLastStep ? "Finish" : "Next"}
              </button>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </aside>
  );
}
