import Link from "next/link";
import { useEffect, useRef } from "react";
import { MAX_BPM, MIN_BPM } from "@/hooks/useMetronome";
import { useWakeLock } from "@/hooks/useWakeLock";
import { apiState } from "@/services/state";
import { localDateStr } from "@/utils/practiceDate";
import { practicePost } from "@/utils/practiceApi";

/**
 * 吉他跟练共用单行无框底栏：−  BPM  +   ▶/❚❚   ◎
 * 真实播放累计满 60s 且已登录时静默上报一次 activity。
 */
export function DrillTransportBar({
  bpm,
  onBpmChange,
  playing,
  onToggle,
  activityKey,
  extraControl,
}: {
  bpm: number;
  onBpmChange: (next: number) => void;
  playing: boolean;
  onToggle: () => void;
  activityKey: "fretboard" | "chord" | "rhythm";
  extraControl?: React.ReactNode;
}) {
  useWakeLock(playing);
  const secondsRef = useRef(0);
  const reportedRef = useRef(false);

  useEffect(() => {
    if (!playing) return;
    const timer = window.setInterval(() => {
      secondsRef.current += 1;
      if (
        secondsRef.current >= 60 &&
        !reportedRef.current &&
        apiState.authToken
      ) {
        reportedRef.current = true;
        void practicePost("activity", {
          activity: activityKey,
          seconds: 60,
          practicedOn: localDateStr(),
        }).catch(() => {
          reportedRef.current = false;
        });
      }
    }, 1000);
    return () => window.clearInterval(timer);
  }, [playing, activityKey]);

  const clampBpm = (val: number) => Math.min(MAX_BPM, Math.max(MIN_BPM, val));

  return (
    <div className="mx-auto flex w-full max-w-md items-center justify-between gap-2 rounded-full bg-[#f7f7f7] px-2.5 py-2">
      <div className="flex items-center gap-1.5">
        <button
          type="button"
          onClick={() => onBpmChange(clampBpm(bpm - 5))}
          aria-label="减慢速度"
          className="flex h-10 w-10 items-center justify-center rounded-full border-0 bg-white text-lg text-[#1a1a1a]"
        >
          −
        </button>
        <span className="min-w-[52px] text-center font-mono text-lg font-medium tabular-nums text-[#1a1a1a]">
          {bpm}
        </span>
        <button
          type="button"
          onClick={() => onBpmChange(clampBpm(bpm + 5))}
          aria-label="加快速度"
          className="flex h-10 w-10 items-center justify-center rounded-full border-0 bg-white text-lg text-[#1a1a1a]"
        >
          +
        </button>
      </div>

      <div className="flex items-center gap-2">
        {extraControl}
        <button
          type="button"
          onClick={onToggle}
          aria-label={playing ? "暂停" : "开始"}
          aria-pressed={playing}
          className="flex h-11 w-11 items-center justify-center rounded-full border-0 bg-[#1a1a1a] text-white"
        >
          {playing ? (
            <svg
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.7"
              strokeLinecap="round"
              strokeLinejoin="round"
              className="h-5 w-5"
              aria-hidden
            >
              <path d="M9 6.5v11" />
              <path d="M15 6.5v11" />
            </svg>
          ) : (
            <svg
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.7"
              strokeLinecap="round"
              strokeLinejoin="round"
              className="h-5 w-5"
              aria-hidden
            >
              <path d="M8 6.5L18 12L8 17.5V6.5Z" />
            </svg>
          )}
        </button>

        <Link
          href={`/record?mode=video&bpm=${bpm}`}
          aria-label="去录制"
          className="flex h-10 w-10 items-center justify-center rounded-full border border-solid border-[#e5e5e5] bg-white text-[#1a1a1a]"
        >
          <svg
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.7"
            strokeLinecap="round"
            strokeLinejoin="round"
            className="h-4 w-4"
            aria-hidden
          >
            <circle cx="12" cy="12" r="8" />
            <circle cx="12" cy="12" r="3" fill="currentColor" stroke="none" />
          </svg>
        </Link>
      </div>
    </div>
  );
}
