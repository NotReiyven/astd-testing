import { useState, useEffect, useRef, useMemo, useCallback } from "react";
import { motion, AnimatePresence } from "framer-motion";
import {
  ArrowUpRight,
  Check,
  Copy,
  ExternalLink,
  Globe,
  Lock,
  ShieldAlert,
  X,
} from "lucide-react";
import { useExternalLinkStore } from "../../../store/useExternalLinkStore";
import { triggerHaptic } from "../../../data/helpers";
import {
  MOTION_EASING_ARRAY,
  usePrefersReducedMotion,
} from "../../../lib/motionTokens";
import { BrandLogo } from "../shared/BrandLogo";
import { logger } from "../../../lib/logger";

export function ExternalLinkModal() {
  const { isOpen, targetUrl, closeModal } = useExternalLinkStore();
  const reducedMotion = usePrefersReducedMotion();
  const [trustDomain, setTrustDomain] = useState(false);
  const [copied, setCopied] = useState(false);
  const [expanded, setExpanded] = useState(false);
  const cancelBtnRef = useRef<HTMLButtonElement>(null);
  const modalRef = useRef<HTMLDivElement>(null);
  const copyTimerRef = useRef<number | null>(null);

  const handleClose = useCallback(() => {
    triggerHaptic("light");
    closeModal();
    setTrustDomain(false);
    setExpanded(false);
    setCopied(false);
  }, [closeModal]);

  useEffect(() => {
    if (isOpen) {
      setTimeout(() => cancelBtnRef.current?.focus(), 30);
    } else {
      setTrustDomain(false);
      setExpanded(false);
      setCopied(false);
    }
  }, [isOpen]);

  useEffect(() => {
    return () => {
      if (copyTimerRef.current) window.clearTimeout(copyTimerRef.current);
    };
  }, []);

  useEffect(() => {
    if (!isOpen) return;

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        handleClose();
        return;
      }

      if (e.key === "Tab" && modalRef.current) {
        const focusable = modalRef.current.querySelectorAll<HTMLElement>(
          'button:not([disabled]), [href], input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])'
        );
        if (focusable.length === 0) return;
        const first = focusable[0];
        const last = focusable[focusable.length - 1];

        if (e.shiftKey) {
          if (
            document.activeElement === first ||
            !modalRef.current.contains(document.activeElement)
          ) {
            e.preventDefault();
            last.focus();
          }
        } else {
          if (
            document.activeElement === last ||
            !modalRef.current.contains(document.activeElement)
          ) {
            e.preventDefault();
            first.focus();
          }
        }
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [isOpen, handleClose]);

  const parsedUrl = useMemo(() => {
    if (!isOpen || !targetUrl) {
      return {
        domain: "",
        protocol: "",
        pathAndQuery: "",
        isSecure: true,
        isValid: false,
      };
    }
    try {
      const url = new URL(targetUrl);
      const isHttps = url.protocol === "https:";
      const pathAndQuery = `${
        url.pathname === "/" && !url.search && !url.hash ? "" : url.pathname
      }${url.search}${url.hash}`;
      return {
        domain: url.hostname,
        protocol: url.protocol.replace(":", "").toUpperCase(),
        pathAndQuery,
        isSecure: isHttps,
        isValid: url.protocol === "https:" || url.protocol === "http:",
      };
    } catch (e) {
      logger.warn(
        "ASTD-EXT-001",
        "Invalid target URL parsed in ExternalLinkModal",
        {
          scope: "ExternalLinkModal",
          action: "parseDomain",
          metadata: { targetUrl },
          error: e,
        }
      );
      return {
        domain: targetUrl,
        protocol: "",
        pathAndQuery: "",
        isSecure: false,
        isValid: false,
      };
    }
  }, [isOpen, targetUrl]);

  const { domain, protocol, pathAndQuery, isSecure } = parsedUrl;
  const isLongPath = pathAndQuery.length > 64;

  const handleCopyUrl = async () => {
    if (!targetUrl) return;
    try {
      await navigator.clipboard.writeText(targetUrl);
      triggerHaptic("light");
      setCopied(true);
      if (copyTimerRef.current) window.clearTimeout(copyTimerRef.current);
      copyTimerRef.current = window.setTimeout(() => setCopied(false), 1800);
    } catch {
      // Clipboard API unavailable
    }
  };

  const handleContinue = () => {
    triggerHaptic("medium");
    if (trustDomain && domain) {
      try {
        const trustedCache = JSON.parse(
          localStorage.getItem("astd_trusted_domains") || "{}"
        );
        trustedCache[domain] = true;
        localStorage.setItem(
          "astd_trusted_domains",
          JSON.stringify(trustedCache)
        );
      } catch (e) {
        logger.warn(
          "ASTD-EXT-002",
          "Failed to persist trusted domain to localStorage",
          {
            scope: "ExternalLinkModal",
            action: "handleContinue",
            metadata: { domain },
            error: e,
          }
        );
      }
    }
    window.open(targetUrl, "_blank", "noopener,noreferrer");
    handleClose();
  };

  return (
    <AnimatePresence>
      {isOpen && targetUrl && (
        <motion.div
          ref={modalRef}
          onClick={(e) => {
            if (e.target === e.currentTarget) handleClose();
          }}
          className="fixed inset-0 z-[100040] flex items-center justify-center p-4 bg-black/80 select-none font-sans"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0, pointerEvents: "none" }}
          transition={{ duration: reducedMotion ? 0.01 : 0.12 }}
          role="dialog"
          aria-modal="true"
          aria-labelledby="external-link-title"
          aria-describedby="external-link-desc"
        >
          <motion.div
            initial={reducedMotion ? { opacity: 0 } : { opacity: 0, y: 8 }}
            animate={reducedMotion ? { opacity: 1 } : { opacity: 1, y: 0 }}
            exit={reducedMotion ? { opacity: 0 } : { opacity: 0, y: 6 }}
            transition={{
              duration: reducedMotion ? 0.01 : 0.14,
              ease: MOTION_EASING_ARRAY.easeOut,
            }}
            style={{ willChange: "transform, opacity" }}
            className="relative w-full max-w-[468px]"
          >
            <div
              aria-hidden="true"
              className="hidden sm:block absolute inset-0 translate-x-[6px] translate-y-[6px] border border-foreground/30 bg-foreground/12 p-slash-bg pointer-events-none"
            />

            <div className="relative bg-card border-2 border-foreground p-cut-sm overflow-hidden">
              <BrandLogo className="pointer-events-none select-none absolute -right-8 -bottom-8 w-36 h-36 text-foreground/[0.04] -rotate-[14deg]" />

              {/* Header */}
              <div className="relative z-10 px-5 py-4 border-b-2 border-foreground bg-background p-halftone flex items-start justify-between gap-3">
                <div className="flex items-start gap-3 min-w-0">
                  <div
                    className={`p-skew w-9 h-9 border flex items-center justify-center shrink-0 ${
                      isSecure
                        ? "bg-foreground text-background border-foreground"
                        : "bg-[#b91c1c] text-white border-[#dc2626]"
                    }`}
                  >
                    {isSecure ? (
                      <ExternalLink
                        className="w-4 h-4 p-unskew"
                        aria-hidden="true"
                      />
                    ) : (
                      <ShieldAlert
                        className="w-4 h-4 p-unskew"
                        aria-hidden="true"
                      />
                    )}
                  </div>
                  <div className="min-w-0">
                    <div className="flex items-center gap-2 mb-0.5 flex-wrap">
                      <span className="text-[9.5px] font-mono font-bold uppercase tracking-[0.18em] text-muted-foreground">
                        EXTERNAL LINK
                      </span>
                      {protocol && (
                        <span
                          className={`p-skew inline-flex items-center px-1.5 py-[1px] border text-[9px] font-mono font-black uppercase ${
                            isSecure
                              ? "border-border-strong bg-card text-foreground"
                              : "border-[#dc2626] bg-[#b91c1c] text-white"
                          }`}
                        >
                          <span className="p-unskew inline-flex items-center gap-1 leading-none">
                            {isSecure && (
                              <Lock className="w-2.5 h-2.5" aria-hidden="true" />
                            )}
                            {protocol}
                          </span>
                        </span>
                      )}
                    </div>
                    <h3
                      id="external-link-title"
                      className="text-[16px] font-black italic uppercase tracking-tight text-foreground leading-snug"
                    >
                      Leaving Application
                    </h3>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={handleClose}
                  className="game-diamond w-7 h-7 bg-[#b91c1c] hover:bg-[#dc2626] border border-[#f87171]/60 text-white flex items-center justify-center transition-colors cursor-pointer shrink-0"
                  aria-label="Close dialog"
                >
                  <X className="w-3.5 h-3.5 game-undiamond" />
                </button>
              </div>

              {/* Body */}
              <div className="relative z-10 px-5 py-4 space-y-4">
                <p
                  id="external-link-desc"
                  className="text-[12.5px] text-muted-foreground leading-relaxed"
                >
                  This link opens outside ASTD Value List. We do not control the
                  content, privacy practices, or safety of third-party sites.
                </p>

                {/* Destination Box */}
                <div className="border border-border-strong bg-background overflow-hidden">
                  <div className="px-3.5 py-2.5 flex items-center justify-between gap-2 border-b border-border bg-card/70">
                    <div className="flex items-center gap-2 min-w-0">
                      <Globe
                        className="w-3.5 h-3.5 text-foreground shrink-0"
                        aria-hidden="true"
                      />
                      <span className="font-mono text-[12px] font-bold text-foreground truncate">
                        {domain}
                      </span>
                    </div>

                    <button
                      type="button"
                      onClick={handleCopyUrl}
                      className="p-skew px-2.5 py-1 border border-border-strong hover:border-foreground bg-background hover:bg-foreground text-muted-foreground hover:text-background text-[10px] font-mono font-bold uppercase transition-colors cursor-pointer shrink-0"
                      aria-label="Copy destination URL"
                    >
                      <span className="p-unskew inline-flex items-center gap-1 leading-none">
                        {copied ? (
                          <>
                            <Check className="w-3 h-3" aria-hidden="true" />
                            <span>Copied</span>
                          </>
                        ) : (
                          <>
                            <Copy className="w-3 h-3" aria-hidden="true" />
                            <span>Copy</span>
                          </>
                        )}
                      </span>
                    </button>
                  </div>

                  {pathAndQuery && (
                    <div className="px-3.5 py-2.5">
                      <p
                        className={`font-mono text-[11px] text-muted-foreground leading-relaxed select-text ${
                          expanded ? "break-all" : "truncate"
                        }`}
                        title={targetUrl}
                      >
                        {pathAndQuery}
                      </p>
                      {isLongPath && (
                        <button
                          type="button"
                          onClick={() => setExpanded((prev) => !prev)}
                          className="mt-1.5 text-[10.5px] font-mono uppercase tracking-wider text-foreground hover:underline cursor-pointer"
                        >
                          {expanded ? "Hide full path" : "Show full path"}
                        </button>
                      )}
                    </div>
                  )}

                  {!isSecure && (
                    <div className="px-3.5 py-2 border-t border-[#dc2626]/50 bg-[#b91c1c]/15 flex items-center gap-2 text-[11px] text-[#ef4444] font-medium">
                      <ShieldAlert
                        className="w-3.5 h-3.5 shrink-0"
                        aria-hidden="true"
                      />
                      <span>
                        Unencrypted HTTP link. Avoid entering sensitive details.
                      </span>
                    </div>
                  )}
                </div>

                {/* Trust Domain Checkbox */}
                <label className="inline-flex items-center gap-2.5 cursor-pointer group select-none">
                  <span className="relative flex items-center justify-center shrink-0">
                    <input
                      id="trust-domain-checkbox"
                      name="trust_domain"
                      type="checkbox"
                      checked={trustDomain}
                      onChange={(e) => setTrustDomain(e.target.checked)}
                      className="peer sr-only"
                    />
                    <span
                      aria-hidden="true"
                      className="w-4 h-4 border-2 border-border-strong bg-background transition-colors peer-checked:bg-foreground peer-checked:border-foreground peer-focus-visible:ring-2 peer-focus-visible:ring-foreground flex items-center justify-center"
                    >
                      {trustDomain && (
                        <Check className="w-3 h-3 text-background stroke-[3]" />
                      )}
                    </span>
                  </span>
                  <span className="text-[12px] text-muted-foreground group-hover:text-foreground transition-colors">
                    Don&apos;t ask again for{" "}
                    <strong className="font-bold text-foreground font-mono text-[11.5px]">
                      {domain}
                    </strong>
                  </span>
                </label>
              </div>

              {/* Footer */}
              <div className="relative z-10 px-5 py-3.5 border-t-2 border-foreground bg-background flex items-center justify-between gap-3">
                <span className="hidden sm:inline-flex items-center gap-1.5 text-[10px] font-mono uppercase tracking-wider text-muted-foreground">
                  <kbd className="px-1.5 py-0.5 border border-border-strong bg-card text-foreground font-bold">
                    ESC
                  </kbd>
                  <span>Cancel</span>
                </span>

                <div className="flex items-center justify-end gap-2.5 w-full sm:w-auto">
                  <button
                    ref={cancelBtnRef}
                    type="button"
                    onClick={handleClose}
                    className="p-skew p-hard-press flex-1 sm:flex-none px-4 py-2 border border-border-strong hover:border-foreground bg-card text-foreground text-[11px] font-black italic uppercase tracking-wider cursor-pointer"
                  >
                    <span className="p-unskew block">Cancel</span>
                  </button>
                  <button
                    type="button"
                    onClick={handleContinue}
                    className="p-skew p-hard-press p-hard-shadow-sm flex-1 sm:flex-none px-4 py-2 bg-foreground text-background border border-foreground text-[11px] font-black italic uppercase tracking-wider cursor-pointer"
                  >
                    <span className="p-unskew inline-flex items-center justify-center gap-1.5">
                      <span>Continue</span>
                      <ArrowUpRight className="w-3.5 h-3.5" aria-hidden="true" />
                    </span>
                  </button>
                </div>
              </div>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
