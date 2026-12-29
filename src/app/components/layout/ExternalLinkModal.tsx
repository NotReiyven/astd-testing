import { useState, useEffect, useRef, useMemo } from "react";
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
import { logger } from "../../../lib/logger";

export function ExternalLinkModal() {
  const { isOpen, targetUrl, closeModal } = useExternalLinkStore();
  const [trustDomain, setTrustDomain] = useState(false);
  const [copied, setCopied] = useState(false);
  const [expanded, setExpanded] = useState(false);
  const cancelBtnRef = useRef<HTMLButtonElement>(null);
  const modalRef = useRef<HTMLDivElement>(null);
  const copyTimerRef = useRef<number | null>(null);

  const handleClose = () => {
    triggerHaptic("light");
    closeModal();
    setTrustDomain(false);
    setExpanded(false);
    setCopied(false);
  };

  useEffect(() => {
    if (isOpen) {
      setTimeout(() => cancelBtnRef.current?.focus(), 50);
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
  }, [isOpen, closeModal]);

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
      const pathAndQuery = `${url.pathname === "/" && !url.search && !url.hash ? "" : url.pathname}${url.search}${url.hash}`;
      return {
        domain: url.hostname,
        protocol: url.protocol.replace(":", "").toUpperCase(),
        pathAndQuery,
        isSecure: isHttps,
        isValid: url.protocol === "https:" || url.protocol === "http:",
      };
    } catch (e) {
      logger.warn("ASTD-EXT-001", "Invalid target URL parsed in ExternalLinkModal", {
        scope: "ExternalLinkModal",
        action: "parseDomain",
        metadata: { targetUrl },
        error: e,
      });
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
        logger.warn("ASTD-EXT-002", "Failed to persist trusted domain to localStorage", {
          scope: "ExternalLinkModal",
          action: "handleContinue",
          metadata: { domain },
          error: e,
        });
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
          className="fixed inset-0 z-[200] flex items-center justify-center p-4 bg-black/80 backdrop-blur-[2px] select-none font-sans"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.14 }}
          role="dialog"
          aria-modal="true"
          aria-labelledby="external-link-title"
          aria-describedby="external-link-desc"
        >
          <motion.div
            initial={{ opacity: 0, scale: 0.96, y: 8 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.96, y: 8 }}
            transition={{ type: "spring", bounce: 0, duration: 0.24 }}
            className="relative w-full max-w-[460px] bg-card border border-border-strong rounded-xl overflow-hidden shadow-[0_28px_72px_-20px_rgba(0,0,0,0.85)]"
          >
            {/* Subtle corner registration marks */}
            <span
              aria-hidden="true"
              className="pointer-events-none absolute top-2 left-2 w-2.5 h-2.5 border-t border-l border-foreground/20 z-10"
            />
            <span
              aria-hidden="true"
              className="pointer-events-none absolute top-2 right-2 w-2.5 h-2.5 border-t border-r border-foreground/20 z-10"
            />

            {/* Header strip */}
            <div className="relative px-5 pt-5 pb-4 border-b border-border bg-canvas-dots flex items-start justify-between gap-3">
              <div className="flex items-start gap-3.5 min-w-0">
                <div
                  className={`w-10 h-10 rounded-lg border flex items-center justify-center shrink-0 ${
                    isSecure
                      ? "bg-secondary border-border-strong text-foreground"
                      : "bg-warning/10 border-warning/35 text-warning"
                  }`}
                >
                  {isSecure ? (
                    <ExternalLink className="w-[18px] h-[18px]" aria-hidden="true" />
                  ) : (
                    <ShieldAlert className="w-[18px] h-[18px]" aria-hidden="true" />
                  )}
                </div>
                <div className="min-w-0">
                  <div className="flex items-center gap-2 mb-0.5">
                    <span className="text-[10px] font-mono uppercase tracking-[0.14em] text-muted-foreground">
                      External Link
                    </span>
                    {protocol && (
                      <span
                        className={`inline-flex items-center gap-1 px-1.5 py-[1px] rounded border text-[9.5px] font-mono font-semibold uppercase tracking-wide ${
                          isSecure
                            ? "border-border-strong bg-background/80 text-muted-foreground"
                            : "border-warning/40 bg-warning/10 text-warning"
                        }`}
                      >
                        {isSecure && <Lock className="w-2.5 h-2.5" aria-hidden="true" />}
                        {protocol}
                      </span>
                    )}
                  </div>
                  <h3
                    id="external-link-title"
                    className="text-[16px] font-bold text-foreground tracking-tight leading-snug"
                  >
                    Leaving application
                  </h3>
                </div>
              </div>

              <button
                type="button"
                onClick={handleClose}
                className="text-muted-foreground hover:text-foreground hover:bg-muted transition-colors p-1.5 rounded-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary cursor-pointer shrink-0"
                aria-label="Close dialog"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Body */}
            <div className="px-5 py-5 space-y-4">
              <p
                id="external-link-desc"
                className="text-[13px] text-muted-foreground leading-relaxed"
              >
                This link opens outside ASTD Value List. We do not control the
                content, privacy practices, or safety of third-party sites.
              </p>

              {/* Destination box */}
              <div className="rounded-lg border border-border bg-background overflow-hidden">
                <div className="px-3.5 py-2.5 flex items-center justify-between gap-2 border-b border-border/80 bg-card/60">
                  <div className="flex items-center gap-2 min-w-0">
                    <Globe
                      className="w-3.5 h-3.5 text-muted-foreground shrink-0"
                      aria-hidden="true"
                    />
                    <span className="font-mono text-[12px] font-semibold text-foreground truncate">
                      {domain}
                    </span>
                  </div>

                  <button
                    type="button"
                    onClick={handleCopyUrl}
                    className="inline-flex items-center gap-1 px-2 py-1 rounded-md border border-border bg-secondary/70 hover:bg-muted hover:border-border-strong text-[11px] font-medium text-muted-foreground hover:text-foreground transition-colors cursor-pointer shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
                    aria-label="Copy destination URL"
                  >
                    {copied ? (
                      <>
                        <Check className="w-3 h-3 text-success" aria-hidden="true" />
                        <span className="text-foreground">Copied</span>
                      </>
                    ) : (
                      <>
                        <Copy className="w-3 h-3" aria-hidden="true" />
                        <span>Copy</span>
                      </>
                    )}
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
                        className="mt-1.5 text-[11px] font-medium text-foreground/75 hover:text-foreground underline underline-offset-2 cursor-pointer transition-colors"
                      >
                        {expanded ? "Hide full path" : "Show full path"}
                      </button>
                    )}
                  </div>
                )}

                {!isSecure && (
                  <div className="px-3.5 py-2 border-t border-warning/25 bg-warning/8 flex items-center gap-2 text-[11px] text-warning font-medium">
                    <ShieldAlert className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                    <span>Unencrypted HTTP link. Avoid entering sensitive details.</span>
                  </div>
                )}
              </div>

              {/* Custom checkbox */}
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
                    className="w-4 h-4 rounded-[4px] border border-border-strong bg-background transition-colors peer-checked:bg-primary peer-checked:border-primary peer-focus-visible:ring-2 peer-focus-visible:ring-primary peer-focus-visible:ring-offset-2 peer-focus-visible:ring-offset-card flex items-center justify-center"
                  >
                    {trustDomain && (
                      <Check className="w-3 h-3 text-primary-foreground stroke-[3]" />
                    )}
                  </span>
                </span>
                <span className="text-[12px] text-muted-foreground group-hover:text-foreground transition-colors">
                  Don&apos;t ask again for{" "}
                  <strong className="font-semibold text-foreground font-mono text-[11.5px]">
                    {domain}
                  </strong>
                </span>
              </label>
            </div>

            {/* Footer */}
            <div className="px-5 py-3.5 border-t border-border bg-background/70 flex items-center justify-between gap-3">
              <span className="hidden sm:inline-flex items-center gap-1.5 text-[11px] text-muted-foreground">
                <kbd className="px-1.5 py-0.5 rounded border border-border bg-card font-mono text-[10px] text-foreground/75">
                  Esc
                </kbd>
                <span>to cancel</span>
              </span>

              <div className="flex items-center justify-end gap-2 w-full sm:w-auto">
                <button
                  ref={cancelBtnRef}
                  type="button"
                  onClick={handleClose}
                  className="flex-1 sm:flex-none px-3.5 py-2 rounded-lg border border-border bg-secondary/70 hover:bg-muted hover:border-border-strong text-foreground text-[12px] font-semibold transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={handleContinue}
                  className="flex-1 sm:flex-none px-4 py-2 rounded-lg bg-primary hover:bg-primary/90 text-primary-foreground text-[12px] font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary cursor-pointer inline-flex items-center justify-center gap-1.5"
                >
                  <span>Continue to site</span>
                  <ArrowUpRight className="w-3.5 h-3.5" aria-hidden="true" />
                </button>
              </div>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
