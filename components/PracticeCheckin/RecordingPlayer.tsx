import { useEffect, useRef, useState, type SyntheticEvent } from "react";
import { recordingObjectUrl } from "@/utils/practiceApi";
import { formatClock } from "@/utils/practiceSummary";

export function RecordingPlayer({
  id,
  kind,
  title,
  durationSeconds,
  variant = "full",
}: {
  id: number;
  kind: string;
  title: string;
  durationSeconds?: number | null;
  /** clip：首页当天记录用的小缩略图，只显示画面、播放键和时长，不显示标题 */
  variant?: "full" | "clip";
}) {
  const mediaRef = useRef<HTMLMediaElement | null>(null);
  const [url, setUrl] = useState<string | null>(null);
  const [playing, setPlaying] = useState(false);
  const [current, setCurrent] = useState(0);
  const [duration, setDuration] = useState(durationSeconds ?? 0);

  useEffect(() => {
    let objectUrl = "";
    let cancelled = false;
    recordingObjectUrl(id)
      .then((next) => {
        if (cancelled) {
          URL.revokeObjectURL(next);
          return;
        }
        objectUrl = next;
        setUrl(next);
      })
      .catch(() => setUrl(null));
    return () => {
      cancelled = true;
      if (objectUrl) URL.revokeObjectURL(objectUrl);
    };
  }, [id]);

  function syncDuration(media: HTMLMediaElement) {
    if (Number.isFinite(media.duration) && media.duration > 0) {
      setDuration(media.duration);
      return;
    }
    if (durationSeconds && durationSeconds > 0) setDuration(durationSeconds);
  }

  function toggle() {
    const media = mediaRef.current;
    if (!media) return;
    if (media.paused) {
      void media.play();
      setPlaying(true);
    } else {
      media.pause();
      setPlaying(false);
    }
  }

  const mediaProps = {
    src: url,
    onTimeUpdate: (event: SyntheticEvent<HTMLMediaElement>) => {
      setCurrent(event.currentTarget.currentTime);
    },
    onLoadedMetadata: (event: SyntheticEvent<HTMLMediaElement>) => {
      syncDuration(event.currentTarget);
    },
    onEnded: () => setPlaying(false),
    onPause: () => setPlaying(false),
    onPlay: () => setPlaying(true),
  };

  if (variant === "clip") {
    const clipDuration =
      duration > 0 ? duration : durationSeconds && durationSeconds > 0 ? durationSeconds : 0;
    if (kind === "audio") {
      return (
        <div className="flex h-[88px] w-[148px] flex-col items-center justify-center gap-2 rounded-[8px] border border-solid border-[#ececec] bg-[#f7f7f7]">
          {url && (
            <audio
              ref={(node) => {
                mediaRef.current = node;
              }}
              {...mediaProps}
            />
          )}
          <button
            type="button"
            onClick={toggle}
            disabled={!url}
            aria-label={playing ? "暂停" : "播放"}
            className="flex h-7 w-7 items-center justify-center rounded-full border-0 bg-[#1a1a1a] p-0 text-white"
          >
            {playing ? (
              <svg width="10" height="10" viewBox="0 0 10 10" aria-hidden>
                <path d="M2 1.5h2v7H2zm4 0h2v7H6z" fill="currentColor" />
              </svg>
            ) : (
              <svg width="11" height="12" viewBox="0 0 11 12" aria-hidden>
                <path d="M2 1.5L9.5 6L2 10.5V1.5Z" fill="currentColor" />
              </svg>
            )}
          </button>
          <span className="font-mono text-[10px] tabular-nums text-[#737373]">
            {playing && clipDuration > 0
              ? `${formatClock(current)} / ${formatClock(clipDuration)}`
              : clipDuration > 0
                ? formatClock(clipDuration)
                : "音频"}
          </span>
        </div>
      );
    }
    return (
      <div
        className="relative h-[88px] w-[148px] shrink-0 overflow-hidden rounded-[8px] bg-[#1c1b18]"
        style={{
          backgroundImage:
            "linear-gradient(145deg, #2b2923 0%, #1c1b18 100%)",
        }}
      >
        {url && (
          <video
            ref={(node) => {
              mediaRef.current = node;
            }}
            playsInline
            preload="metadata"
            className="absolute inset-0 h-full w-full object-cover"
            onClick={toggle}
            {...mediaProps}
          />
        )}
        {!playing && (
          <button
            type="button"
            onClick={toggle}
            disabled={!url}
            aria-label="播放"
            className="absolute left-1/2 top-1/2 z-[1] flex h-7 w-7 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full border-0 bg-white/[0.92] p-0"
          >
            <svg width="11" height="12" viewBox="0 0 11 12" fill="none" aria-hidden>
              <path d="M2 1.5L9.5 6L2 10.5V1.5Z" fill="#1a1a1a" />
            </svg>
          </button>
        )}
        {clipDuration > 0 && (
          <span className="absolute bottom-1 right-[5px] z-[1] rounded bg-black/45 px-[5px] py-px text-[10px] tabular-nums text-white/[0.88]">
            {playing ? formatClock(current) : formatClock(clipDuration)}
          </span>
        )}
      </div>
    );
  }

  if (!url)
    return <div className="h-24 animate-pulse rounded-lg bg-[#f7f7f7]" />;


  return (
    <div className="overflow-hidden rounded-lg border border-[#ececec] bg-[#f7f7f7]">
      {kind === "audio" ? (
        <audio
          ref={(node) => {
            mediaRef.current = node;
          }}
          {...mediaProps}
        />
      ) : (
        <video
          ref={(node) => {
            mediaRef.current = node;
          }}
          playsInline
          className="aspect-video w-full bg-[#26251e]"
          onClick={toggle}
          {...mediaProps}
        />
      )}
      <div className="flex items-center gap-3 px-3 py-2">
        <button
          type="button"
          onClick={toggle}
          className="flex h-8 w-8 items-center justify-center rounded-md border border-[#e5e5e5] text-[#1a1a1a]"
          aria-label={playing ? "暂停" : "播放"}
        >
          {playing ? (
            <svg width="10" height="10" viewBox="0 0 10 10" aria-hidden>
              <path d="M2 1.5h2v7H2zm4 0h2v7H6z" fill="currentColor" />
            </svg>
          ) : (
            <svg width="10" height="10" viewBox="0 0 10 10" aria-hidden>
              <path d="M2.5 1.4v7.2L8.4 5z" fill="currentColor" />
            </svg>
          )}
        </button>
        <input
          type="range"
          min={0}
          max={duration || 0}
          step={0.1}
          value={Math.min(current, duration || 0)}
          className="practice-range"
          aria-label="进度"
          onChange={(event) => {
            const next = Number(event.target.value);
            const media = mediaRef.current;
            if (!media) return;
            media.currentTime = next;
            setCurrent(next);
          }}
        />
        <span className="w-16 shrink-0 text-right font-mono text-xs text-[#737373]">
          {duration > 0 ? formatClock(current) : ""}
        </span>
      </div>
      <p className="border-t border-[#e6e5e0] px-3 py-2 text-sm text-[#737373]">
        {title}
      </p>
    </div>
  );
}
