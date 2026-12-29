import { motion } from "framer-motion";
import { BrandLogo } from "../shared/BrandLogo";
import { usePrefersReducedMotion } from "../../../lib/motionTokens";

export function SplashScreen({ visible }: { visible: boolean }) {
  const reducedMotion = usePrefersReducedMotion();

  return (
    <motion.div
      aria-hidden={!visible}
      className="fixed inset-0 z-[1000000] pointer-events-none flex items-center justify-center bg-canvas-dots"
      animate={{ opacity: visible ? 1 : 0 }}
      transition={{ duration: reducedMotion ? 0.12 : 0.32, ease: "easeOut" }}
    >
      <div className="flex flex-col items-center gap-6 select-none px-6">
        {/* Crisp Logo Mark */}
        <motion.div
          initial={reducedMotion ? false : { scale: 0.94, opacity: 0 }}
          animate={{ scale: 1, opacity: 1 }}
          transition={{ duration: reducedMotion ? 0 : 0.35, ease: [0.22, 1, 0.36, 1] }}
          className="relative w-14 h-14 rounded-[12px] bg-card border border-border-strong flex items-center justify-center shadow-[0_12px_40px_rgba(0,0,0,0.45)]"
        >
          <span
            aria-hidden="true"
            className="pointer-events-none absolute -top-px -left-px w-2.5 h-2.5 border-t border-l border-foreground/60 rounded-tl-[12px]"
          />
          <span
            aria-hidden="true"
            className="pointer-events-none absolute -bottom-px -right-px w-2.5 h-2.5 border-b border-r border-foreground/60 rounded-br-[12px]"
          />
          <BrandLogo className="w-8 h-8 text-foreground" />
        </motion.div>

        {/* Wordmark */}
        <motion.div
          initial={reducedMotion ? false : { opacity: 0, y: 4 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{
            duration: reducedMotion ? 0 : 0.3,
            delay: reducedMotion ? 0 : 0.08,
          }}
          className="flex flex-col items-center"
        >
          <span className="font-display text-foreground text-[22px] tracking-wider leading-none">
            ASTD Value List
          </span>
        </motion.div>

        {/* Sleek Hairline Progress Beam */}
        <div className="relative w-44 h-[2px] rounded-full bg-border overflow-hidden">
          <motion.div
            className="absolute inset-y-0 w-16 rounded-full bg-foreground"
            initial={{ x: "-100%" }}
            animate={
              reducedMotion
                ? { x: "80%" }
                : { x: ["-100%", "290%"] }
            }
            transition={
              reducedMotion
                ? undefined
                : {
                    duration: 1.25,
                    repeat: Infinity,
                    ease: [0.45, 0, 0.55, 1],
                  }
            }
          />
        </div>
      </div>
    </motion.div>
  );
}
