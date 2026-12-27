import { useEffect } from "react";

/** 跟练播放时保持屏幕常亮，避免抱琴途中息屏 */
export function useWakeLock(active: boolean) {
  useEffect(() => {
    if (!active || typeof navigator === "undefined") return;
    const wakeLock = (navigator as any).wakeLock;
    if (!wakeLock?.request) return;

    let cancelled = false;
    let sentinel: { release: () => Promise<void> } | null = null;

    wakeLock
      .request("screen")
      .then((s: { release: () => Promise<void> }) => {
        if (cancelled) {
          void s.release().catch(() => undefined);
        } else {
          sentinel = s;
        }
      })
      .catch(() => undefined);

    return () => {
      cancelled = true;
      if (sentinel) {
        void sentinel.release().catch(() => undefined);
        sentinel = null;
      }
    };
  }, [active]);
}
