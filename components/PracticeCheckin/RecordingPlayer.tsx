import { useEffect, useRef, useState, type SyntheticEvent } from "react";
import { recordingObjectUrl } from "@/utils/practiceApi";
import { formatClock } from "@/utils/practiceSummary";

export function RecordingPlayer({
  id,
  kind,
  title,
  durationSeconds,
}: {
  id: number;
  kind: string;
  title: string;
  durationSeconds?: number | null;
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

  if (!url)
    return <div className="h-24 animate-pulse rounded-lg bg-[#f7f7f4]" />;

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

  return (
    <div className="overflow-hidden rounded-lg border border-[#e6e5e0] bg-[#f2f1ed]">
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
          className="flex h-8 w-8 items-center justify-center rounded-md border border-[#e6e5e0] text-[#26251e]"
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
        <span className="w-16 shrink-0 text-right font-mono text-xs text-[#8a8880]">
          {duration > 0 ? formatClock(current) : ""}
        </span>
      </div>
      <p className="border-t border-[#e6e5e0] px-3 py-2 text-sm text-[#8a8880]">
        {title}
      </p>
    </div>
  );
}
