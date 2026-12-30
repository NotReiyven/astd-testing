// ================================================
// FILE: src/hooks/useGlobalEvents.ts
// ================================================

import React, { useEffect } from "react";
import { GuideType } from "./useGuideSystem";
import { triggerHaptic } from "../data/helpers";
import { useToastStore } from "../store/useToastStore";

interface UseGlobalEventsProps {
  setCompletedGuides: React.Dispatch<
    React.SetStateAction<Record<string, boolean>>
  >;
  setActiveChannel: (id: string) => void;
  setIsRosterOpen: React.Dispatch<React.SetStateAction<boolean>>;
  setIsAnalyzerOpen: React.Dispatch<React.SetStateAction<boolean>>;
  setTutorialTab: React.Dispatch<
    React.SetStateAction<"sandbox" | "simulator" | "theory" | "dictionary">
  >;
  setGuideState: React.Dispatch<
    React.SetStateAction<{ type: GuideType; step: number }>
  >;
}

export function useGlobalEvents({
  setCompletedGuides,
  setActiveChannel,
  setIsRosterOpen,
  setIsAnalyzerOpen,
  setTutorialTab,
  setGuideState,
}: UseGlobalEventsProps) {
  useEffect(() => {
    const handleSetTab = (e: Event) =>
      setTutorialTab(
        (
          e as CustomEvent<
            "sandbox" | "simulator" | "theory" | "dictionary"
          >
        ).detail
      );

    const handleAcademyEvent = (e: Event) => {
      if (e.type === "academy-used-parser")
        setCompletedGuides((p) => ({ ...p, hasUsedParser: true }));
      if (e.type === "academy-used-filter")
        setCompletedGuides((p) => ({ ...p, hasFiltered: true }));
      if (e.type === "academy-passed-sim")
        setCompletedGuides((p) => ({ ...p, hasPassedSim: true }));
      if (e.type === "academy-posted-ad")
        setCompletedGuides((p) => ({ ...p, hasPostedAd: true }));
      if (e.type === "academy-give-get")
        setCompletedGuides((p) => ({ ...p, hasGiveGet: true }));
      if (e.type === "academy-pinned")
        setCompletedGuides((p) => ({ ...p, hasPinned: true }));
      if (e.type === "academy-saved-preset")
        setCompletedGuides((p) => ({ ...p, hasPresets: true }));
      if (e.type === "academy-vault")
        setCompletedGuides((p) => ({ ...p, hasVault: true }));
      if (e.type === "academy-wishlist")
        setCompletedGuides((p) => ({ ...p, hasWishlist: true }));
      if (e.type === "academy-trade-logged")
        setCompletedGuides((p) => ({ ...p, hasTradeJournal: true }));
    };

    const handleWelcomeClosed = () => {
      // The start Guide trigger is now handled directly by WelcomeModal firing the "start-guest-tour" event.
    };

    const handleTradeAdded = (e: Event) => {
      const customEvent = e as CustomEvent<{
        name: string;
        type: "give" | "get";
      }>;
      if (!customEvent.detail) return;
      triggerHaptic("medium");
      setCompletedGuides((p) =>
        p.hasGiveGet ? p : { ...p, hasGiveGet: true }
      );

      const sideLabel = customEvent.detail.type === "give" ? "Give" : "Get";
      useToastStore.getState().addToast(
        `Added ${customEvent.detail.name} to ${sideLabel}`,
        "success",
        {
          dedupeKey: `trade-add:${customEvent.detail.name}:${customEvent.detail.type}`,
          action: {
            label: "Open Calculator",
            onClick: () => {
              setIsAnalyzerOpen(true);
            },
          },
        }
      );

      setGuideState((prev) =>
        prev.type === "guest_tour" && prev.step === 3
          ? { ...prev, step: 4 }
          : prev
      );
    };

    const handleNavigate = (e: Event) => {
      const target = (e as CustomEvent<string>).detail;
      if (target) {
        setActiveChannel(target);
        if (window.innerWidth < 768) setIsRosterOpen(false);
      }
    };

    const handleOpenAnalyzer = () => {
      setIsAnalyzerOpen(true);
      setGuideState((prev) =>
        prev.type === "guest_tour" && prev.step === 2
          ? { ...prev, step: 3 }
          : prev
      );
    };

    const handleToggleAnalyzer = () => {
      setIsAnalyzerOpen((prev) => !prev);
      setGuideState((prev) =>
        prev.type === "guest_tour" && prev.step === 2
          ? { ...prev, step: 3 }
          : prev
      );
    };

    const academyEventNames = [
      "academy-used-parser",
      "academy-used-filter",
      "academy-passed-sim",
      "academy-posted-ad",
      "academy-give-get",
      "academy-pinned",
      "academy-saved-preset",
      "academy-vault",
      "academy-wishlist",
      "academy-trade-logged",
    ];

    window.addEventListener("set-tutorial-tab", handleSetTab);
    academyEventNames.forEach((evt) =>
      window.addEventListener(evt, handleAcademyEvent)
    );
    window.addEventListener("welcome-closed", handleWelcomeClosed);
    window.addEventListener("trade-added", handleTradeAdded);
    window.document.addEventListener("navigate", handleNavigate);
    window.addEventListener("open-analyzer", handleOpenAnalyzer);
    window.addEventListener("toggle-analyzer", handleToggleAnalyzer);

    return () => {
      window.removeEventListener("set-tutorial-tab", handleSetTab);
      academyEventNames.forEach((evt) =>
        window.removeEventListener(evt, handleAcademyEvent)
      );
      window.removeEventListener("welcome-closed", handleWelcomeClosed);
      window.removeEventListener("trade-added", handleTradeAdded);
      window.document.removeEventListener("navigate", handleNavigate);
      window.removeEventListener("open-analyzer", handleOpenAnalyzer);
      window.removeEventListener("toggle-analyzer", handleToggleAnalyzer);
    };
  }, [
    setCompletedGuides,
    setTutorialTab,
    setActiveChannel,
    setIsRosterOpen,
    setIsAnalyzerOpen,
    setGuideState,
  ]);

  return {};
}