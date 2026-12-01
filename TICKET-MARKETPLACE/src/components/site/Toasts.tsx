import { AnimatePresence, motion } from "framer-motion";
import { useStore } from "@/services/store";

export function Toasts() {
  const { toasts } = useStore();
  return (
    <div className="pointer-events-none fixed inset-x-0 top-[calc(var(--safe-top)+68px)] z-[80] flex flex-col items-center gap-2 px-4" aria-live="polite">
      <AnimatePresence>
        {toasts.map((t) => (
          <motion.div
            key={t.id}
            initial={{ opacity: 0, y: -8, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -8 }}
            className={`pointer-events-auto max-w-[520px] rounded-full px-4 py-2.5 text-[13px] font-medium shadow-xl ${t.tone === "warn" ? "bg-[#2a1b05] text-amber-200" : t.tone === "good" ? "bg-ink text-paper" : "bg-ink text-paper"}`}
            role="status"
          >
            {t.text}
          </motion.div>
        ))}
      </AnimatePresence>
    </div>
  );
}
