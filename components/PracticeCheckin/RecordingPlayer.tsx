import { Modal, message } from "antd";
import { useEffect, useRef, useState, type SyntheticEvent } from "react";
import {
  clearRecordingStreamCache,
  getRecordingStreamUrl,
  practiceDelete,
} from "@/utils/practiceApi";
import { formatClock } from "@/utils/practiceSummary";

const SPEEDS = [0.5, 0.75, 1] as const;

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
  variant?: "full" | "clip";
}) {
  const mediaRef = useRef<HTMLMediaElement | null>(null);
  const modalMediaRef = useRef<HTMLMediaElement | null>(null);

  const [url, setUrl] = useState<string | null>(null);
  const [playing, setPlaying] = useState(false);
  const [current, setCurrent] = useState(0);
  const [duration, setDuration] = useState(durationSeconds ?? 0);

  const [reviewOpen, setReviewOpen] = useState(false);
  const [modalPlaying, setModalPlaying] = useState(false);
  const [modalCurrent, setModalCurrent] = useState(0);
  const [rate, setRate] = useState<(typeof SPEEDS)[number]>(1);
  const [mirrored, setMirrored] = useState(false);
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [deleted, setDeleted] = useState(false);

  useEffect(() => {
    let cancelled = false;
    getRecordingStreamUrl(id)
      .then((next) => {
        if (!cancelled) setUrl(next);
      })
      .catch(() => {
        if (!cancelled) setUrl(null);
      });
    return () => {
      cancelled = true;
    };
  }, [id]);

  useEffect(() => {
    const media = modalMediaRef.current as any;
    if (!media) return;
    media.playbackRate = rate;
    media.preservesPitch = true;
    media.webkitPreservesPitch = true;
    media.mozPreservesPitch = true;
  }, [rate, reviewOpen, url]);

  if (deleted) return null;

  function syncDuration(media: HTMLMediaElement) {
    if (Number.isFinite(media.duration) && media.duration > 0) {
      setDuration(media.duration);
      return;
    }
    if (durationSeconds && durationSeconds > 0) setDuration(durationSeconds);
  }

  function toggleInline() {
    const media = mediaRef.current;
    if (!media) return;
    if (media.paused) void media.play().catch(() => undefined);
    else media.pause();
  }

  function toggleModal() {
    const media = modalMediaRef.current;
    if (!media) return;
    if (media.paused) void media.play().catch(() => undefined);
    else media.pause();
  }

  function openReview() {
    mediaRef.current?.pause();
    setModalCurrent(current);
    setModalPlaying(false);
    setReviewOpen(true);
  }

  async function confirmDelete() {
    try {
      setDeleting(true);
      await practiceDelete(`recording/${id}`);
      clearRecordingStreamCache(id);
      setDeleteOpen(false);
      setReviewOpen(false);
      setDeleted(true);
      message.success("已删除");
    } catch (err) {
      message.error(err instanceof Error ? err.message : "删除失败");
    } finally {
      setDeleting(false);
    }
  }

  const inlineMediaProps = {
    src: url ?? undefined,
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

  const expandButton = (
    <button
      type="button"
      onClick={(event) => {
        event.stopPropagation();
        openReview();
      }}
      disabled={!url}
      aria-label="展开复盘"
      className="absolute right-1.5 top-1.5 z-[2] flex h-6 w-6 items-center justify-center rounded-full border-0 bg-black/45 p-0 text-white disabled:opacity-40"
    >
      <svg
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.7"
        strokeLinecap="round"
        strokeLinejoin="round"
        className="h-3.5 w-3.5"
        aria-hidden
      >
        <path d="M14 4h6v6" />
        <path d="M20 4l-6 6" />
        <path d="M10 20H4v-6" />
        <path d="M4 20l6-6" />
      </svg>
    </button>
  );

  const reviewOverlay = reviewOpen ? (
    <div
      className="fixed inset-0 z-[1000] flex flex-col bg-[#1a1a1a] text-white"
      role="dialog"
      aria-modal="true"
      aria-label="视频复盘"
    >
      <div
        className="flex items-center justify-between px-4 py-3"
        style={{ paddingTop: "calc(12px + var(--safe-area-inset-top, 0px))" }}
      >
        <span className="truncate text-sm text-[#e5e5e5]">{title}</span>
        <div className="flex items-center gap-2">
          <button
            type="button"
            aria-label="删除"
            onClick={() => setDeleteOpen(true)}
            className="flex h-9 w-9 items-center justify-center rounded-full border border-solid border-white/20 bg-transparent text-white"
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
              <path d="M4 7h16" />
              <path d="M9 7V5a1 1 0 0 1 1-1h4a1 1 0 0 1 1 1v2" />
              <path d="M6 7l1 12a1 1 0 0 0 1 1h8a1 1 0 0 0 1-1l1-12" />
            </svg>
          </button>
          <button
            type="button"
            aria-label="关闭"
            onClick={() => {
              modalMediaRef.current?.pause();
              setReviewOpen(false);
            }}
            className="flex h-9 w-9 items-center justify-center rounded-full border border-solid border-white/20 bg-transparent text-white"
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
              <path d="M6 6l12 12" />
              <path d="M18 6L6 18" />
            </svg>
          </button>
        </div>
      </div>

      <div className="relative flex min-h-0 flex-1 items-center justify-center px-3">
        {kind === "audio" ? (
          <div className="practice-staff flex h-36 w-full max-w-md items-center justify-center rounded-2xl bg-white/5">
            <audio
              ref={(node) => {
                modalMediaRef.current = node;
              }}
              src={url ?? undefined}
              preload="metadata"
              onLoadedMetadata={(e) => {
                syncDuration(e.currentTarget);
                if (modalCurrent > 0)
                  e.currentTarget.currentTime = modalCurrent;
                const m = e.currentTarget as any;
                m.playbackRate = rate;
                m.preservesPitch = true;
                m.webkitPreservesPitch = true;
              }}
              onTimeUpdate={(e) => setModalCurrent(e.currentTarget.currentTime)}
              onPlay={() => setModalPlaying(true)}
              onPause={() => setModalPlaying(false)}
              onEnded={() => setModalPlaying(false)}
            />
            <span className="font-mono text-3xl tabular-nums text-white">
              {formatClock(modalCurrent)}
            </span>
          </div>
        ) : (
          <video
            ref={(node) => {
              modalMediaRef.current = node;
            }}
            src={url ?? undefined}
            playsInline
            preload="metadata"
            onClick={toggleModal}
            className="max-h-full max-w-full rounded-xl bg-black object-contain"
            style={mirrored ? { transform: "scaleX(-1)" } : undefined}
            onLoadedMetadata={(e) => {
              syncDuration(e.currentTarget);
              if (modalCurrent > 0) e.currentTarget.currentTime = modalCurrent;
              const m = e.currentTarget as any;
              m.playbackRate = rate;
              m.preservesPitch = true;
              m.webkitPreservesPitch = true;
            }}
            onTimeUpdate={(e) => setModalCurrent(e.currentTarget.currentTime)}
            onPlay={() => setModalPlaying(true)}
            onPause={() => setModalPlaying(false)}
            onEnded={() => setModalPlaying(false)}
          />
        )}
      </div>

      <div
        className="space-y-3 px-5 pt-3"
        style={{
          paddingBottom: "calc(20px + var(--safe-area-inset-bottom, 0px))",
        }}
      >
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={toggleModal}
            aria-label={modalPlaying ? "暂停" : "播放"}
            className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full border-0 bg-white text-[#1a1a1a]"
          >
            {modalPlaying ? (
              <svg width="10" height="10" viewBox="0 0 10 10" aria-hidden>
                <path d="M2 1.5h2v7H2zm4 0h2v7H6z" fill="currentColor" />
              </svg>
            ) : (
              <svg width="11" height="12" viewBox="0 0 11 12" aria-hidden>
                <path d="M2 1.5L9.5 6L2 10.5V1.5Z" fill="currentColor" />
              </svg>
            )}
          </button>
          <input
            type="range"
            min={0}
            max={duration || 0}
            step={0.1}
            value={Math.min(modalCurrent, duration || 0)}
            className="practice-range"
            aria-label="播放进度"
            onChange={(event) => {
              const next = Number(event.target.value);
              if (modalMediaRef.current)
                modalMediaRef.current.currentTime = next;
              setModalCurrent(next);
            }}
          />
          <span className="shrink-0 font-mono text-xs tabular-nums text-[#d0d0d0]">
            {formatClock(modalCurrent)} / {formatClock(duration)}
          </span>
        </div>

        <div className="flex items-center justify-between">
          <div className="inline-flex items-center gap-1.5">
            {SPEEDS.map((speed) => (
              <button
                key={speed}
                type="button"
                onClick={() => setRate(speed)}
                aria-pressed={rate === speed}
                className={`h-8 rounded-full border-0 px-3 text-xs tabular-nums ${
                  rate === speed
                    ? "bg-white text-[#1a1a1a]"
                    : "bg-white/15 text-[#e5e5e5]"
                }`}
              >
                {speed}x
              </button>
            ))}
          </div>

          {kind === "video" && (
            <button
              type="button"
              onClick={() => setMirrored((v) => !v)}
              aria-label="镜像翻转"
              aria-pressed={mirrored}
              className={`flex h-8 w-8 items-center justify-center rounded-full border-0 ${
                mirrored ? "bg-white text-[#1a1a1a]" : "bg-white/15 text-white"
              }`}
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
                <path d="M12 4v16" />
                <path d="M8 8L4 12l4 4" />
                <path d="M16 8l4 4-4 4" />
              </svg>
            </button>
          )}
        </div>
      </div>

      <Modal
        title="删除这段记录？"
        open={deleteOpen}
        confirmLoading={deleting}
        okText="删除"
        cancelText="取消"
        onOk={() => void confirmDelete()}
        onCancel={() => setDeleteOpen(false)}
      >
        <p className="text-sm text-[#737373]">删除后无法恢复。</p>
      </Modal>
    </div>
  ) : null;

  if (variant === "clip") {
    const clipDuration =
      duration > 0
        ? duration
        : durationSeconds && durationSeconds > 0
          ? durationSeconds
          : 0;
    if (kind === "audio") {
      return (
        <>
          <div className="relative flex h-[88px] w-[148px] flex-col items-center justify-center gap-2 rounded-[8px] border border-solid border-[#ececec] bg-[#f7f7f7]">
            {expandButton}
            {url && (
              <audio
                ref={(node) => {
                  mediaRef.current = node;
                }}
                preload="metadata"
                {...inlineMediaProps}
              />
            )}
            <button
              type="button"
              onClick={toggleInline}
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
          {reviewOverlay}
        </>
      );
    }

    return (
      <>
        <div className="relative h-[88px] w-[148px] shrink-0 overflow-hidden rounded-[8px] bg-[#1a1a1a]">
          {expandButton}
          {url && (
            <video
              ref={(node) => {
                mediaRef.current = node;
              }}
              playsInline
              preload="metadata"
              className="absolute inset-0 h-full w-full object-cover"
              onClick={toggleInline}
              {...inlineMediaProps}
            />
          )}
          {!playing && (
            <button
              type="button"
              onClick={toggleInline}
              disabled={!url}
              aria-label="播放"
              className="absolute left-1/2 top-1/2 z-[1] flex h-7 w-7 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full border-0 bg-white/[0.92] p-0"
            >
              <svg
                width="11"
                height="12"
                viewBox="0 0 11 12"
                fill="none"
                aria-hidden
              >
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
        {reviewOverlay}
      </>
    );
  }

  if (!url) {
    return <div className="h-24 animate-pulse rounded-lg bg-[#f7f7f7]" />;
  }

  return (
    <>
      <div className="relative overflow-hidden rounded-lg border border-solid border-[#ececec] bg-[#f7f7f7]">
        {expandButton}
        {kind === "audio" ? (
          <audio
            ref={(node) => {
              mediaRef.current = node;
            }}
            preload="metadata"
            {...inlineMediaProps}
          />
        ) : (
          <video
            ref={(node) => {
              mediaRef.current = node;
            }}
            playsInline
            preload="metadata"
            className="aspect-video w-full bg-[#1a1a1a]"
            onClick={toggleInline}
            {...inlineMediaProps}
          />
        )}
        <div className="flex items-center gap-3 px-3 py-2">
          <button
            type="button"
            onClick={toggleInline}
            className="flex h-8 w-8 items-center justify-center rounded-md border border-solid border-[#e5e5e5] bg-white text-[#1a1a1a]"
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
          <span className="w-16 shrink-0 text-right font-mono text-xs tabular-nums text-[#737373]">
            {duration > 0 ? formatClock(current) : ""}
          </span>
        </div>
        <p className="m-0 border-0 border-t border-solid border-t-[#e5e5e5] px-3 py-2 text-sm text-[#737373]">
          {title}
        </p>
      </div>
      {reviewOverlay}
    </>
  );
}
