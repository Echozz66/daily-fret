import { message, Popconfirm } from "antd";
import { useEffect, useRef, useState, type ChangeEvent } from "react";
import { useSnapshot } from "valtio";
import { useMetronome } from "@/hooks/useMetronome";
import { TunerPanel } from "@/components/PracticeTools/TunerPanel";
import {
  recordingActions,
  recordingSession,
  type RecordingMode,
} from "@/stores/recordingSession";

function probeDuration(url: string, kind: RecordingMode): Promise<number> {
  return new Promise((resolve) => {
    const el = document.createElement(kind === "audio" ? "audio" : "video");
    el.preload = "metadata";
    const done = (val: number) => {
      el.removeAttribute("src");
      el.load();
      resolve(val);
    };
    const timer = window.setTimeout(() => done(0), 4000);
    el.onloadedmetadata = () => {
      window.clearTimeout(timer);
      done(Number.isFinite(el.duration) && el.duration > 0 ? el.duration : 0);
    };
    el.onerror = () => {
      window.clearTimeout(timer);
      done(0);
    };
    el.src = url;
  });
}

export function PracticeRecorder({
  open,
  initialMode = "video",
  initialBpm,
  onClose,
  onUploaded,
}: {
  open: boolean;
  initialMode?: RecordingMode;
  initialBpm?: number;
  onClose: () => void;
  onUploaded: () => void;
}) {
  const snap = useSnapshot(recordingSession);
  const [showTuner, setShowTuner] = useState(false);
  const [countdownOn, setCountdownOn] = useState(true);
  const [countdownLeft, setCountdownLeft] = useState<number | null>(null);
  const metro = useMetronome(initialBpm ?? 80);
  const uploadingRef = useRef(false);
  const mountedRef = useRef(true);
  const countdownTimerRef = useRef<number | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (initialBpm && initialBpm >= 30 && initialBpm <= 240) {
      metro.setBpm(initialBpm);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [initialBpm]);

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
      if (countdownTimerRef.current !== null) {
        window.clearInterval(countdownTimerRef.current);
        countdownTimerRef.current = null;
      }
    };
  }, []);

  useEffect(() => {
    return () => {
      metro.stop();
      const phase = recordingSession.phase;
      if (phase === "ready" || phase === "starting") {
        recordingActions.teardown();
      } else if (phase === "preview" || phase === "uploading") {
        recordingActions.releaseStream();
      }
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (recordingSession.phase === "idle") {
      void recordingActions.openDevice(initialMode);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  if (!open) return null;

  const mm = String(Math.floor(snap.seconds / 60)).padStart(2, "0");
  const ss = String(snap.seconds % 60).padStart(2, "0");

  function cancelCountdown() {
    if (countdownTimerRef.current !== null) {
      window.clearInterval(countdownTimerRef.current);
      countdownTimerRef.current = null;
    }
    setCountdownLeft(null);
  }

  function switchMode(next: RecordingMode) {
    if (snap.phase === "recording" || snap.phase === "uploading") return;
    cancelCountdown();
    if (recordingSession.phase === "preview") recordingActions.discard();
    void recordingActions.openDevice(next);
  }

  function handleShutterClick() {
    if (snap.phase === "recording") {
      recordingActions.stop();
      return;
    }
    if (countdownLeft !== null) {
      cancelCountdown();
      return;
    }
    if (!countdownOn) {
      recordingActions.start();
      return;
    }
    let left = 3;
    setCountdownLeft(left);
    countdownTimerRef.current = window.setInterval(() => {
      left -= 1;
      if (left <= 0) {
        cancelCountdown();
        recordingActions.start();
      } else {
        setCountdownLeft(left);
      }
    }, 1000);
  }

  async function handleLocalFile(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;
    cancelCountdown();
    const kind: RecordingMode = file.type.startsWith("audio/")
      ? "audio"
      : "video";
    const probeUrl = URL.createObjectURL(file);
    const dur = await probeDuration(probeUrl, kind);
    URL.revokeObjectURL(probeUrl);
    if (!mountedRef.current) return;
    recordingActions.loadLocalFile(file, dur);
  }

  async function handleUpload() {
    if (uploadingRef.current) return;
    uploadingRef.current = true;
    try {
      const ok = await recordingActions.upload();
      if (!mountedRef.current) return;
      if (ok) {
        message.success("已保存");
        onUploaded();
        onClose();
      } else {
        message.error(recordingSession.error ?? "保存失败");
      }
    } finally {
      uploadingRef.current = false;
    }
  }

  async function handleSaveLocal() {
    try {
      await recordingActions.saveLocal();
      message.success("已存到本地");
    } catch {
      message.error("保存失败");
    }
  }

  const liveVisible =
    snap.mode === "video" &&
    (snap.phase === "starting" ||
      snap.phase === "ready" ||
      snap.phase === "recording");
  const previewVisible = snap.phase === "preview" || snap.phase === "uploading";
  const mirrorLive = snap.facingMode === "user";

  return (
    <div className="flex min-h-[calc(100dvh-var(--app-header-offset)-62px)] flex-col bg-white text-[#1a1a1a] md:min-h-[calc(100dvh-var(--app-header-offset)-2rem)]">
      <input
        ref={fileInputRef}
        type="file"
        accept="video/mp4,video/quicktime,video/webm,audio/mp4,audio/mpeg,audio/wav,audio/ogg,audio/webm,.mp4,.mov,.webm,.m4a,.mp3,.wav,.ogg"
        className="hidden"
        onChange={(event) => void handleLocalFile(event)}
      />

      <div className="flex min-h-0 flex-1 flex-col md:flex-row">
        <div className="flex min-h-0 flex-1 flex-col">
          <div className="relative m-3 flex min-h-[240px] flex-1 items-center justify-center overflow-hidden rounded-2xl bg-[#1a1a1a] md:m-4 md:min-h-[380px]">
            <video
              ref={(el) => recordingActions.attachVideo(el)}
              muted
              playsInline
              className={`absolute inset-0 h-full w-full object-contain ${
                liveVisible ? "" : "hidden"
              }`}
              style={mirrorLive ? { transform: "scaleX(-1)" } : undefined}
            />

            {snap.mode === "audio" &&
              (snap.phase === "ready" || snap.phase === "recording") && (
                <div className="practice-staff flex h-28 w-4/5 items-center justify-center">
                  <p className="bg-[#1a1a1a] px-3 font-mono text-4xl tabular-nums text-white">
                    {snap.phase === "recording" ? `${mm}:${ss}` : "00:00"}
                  </p>
                </div>
              )}

            {previewVisible && snap.previewUrl && snap.mode === "video" && (
              <video
                src={snap.previewUrl}
                controls
                playsInline
                className="absolute inset-0 h-full w-full object-contain"
              />
            )}

            {previewVisible && snap.previewUrl && snap.mode === "audio" && (
              <div className="practice-staff flex h-28 w-4/5 items-center justify-center">
                <audio src={snap.previewUrl} controls className="w-4/5" />
              </div>
            )}

            {snap.phase === "starting" && !snap.error && (
              <p className="relative z-10 font-mono text-[#a3a3a3]">···</p>
            )}

            {countdownLeft !== null && (
              <div className="pointer-events-none absolute inset-0 z-20 flex items-center justify-center bg-[#1a1a1a]/45">
                <span className="text-8xl font-medium tabular-nums text-white">
                  {countdownLeft}
                </span>
              </div>
            )}

            {/* 取景框右上角：前后摄切换 + 本地导入 */}
            {!previewVisible && snap.phase !== "recording" && (
              <div className="absolute right-3 top-3 z-10 flex items-center gap-2">
                {snap.mode === "video" && snap.phase === "ready" && (
                  <button
                    type="button"
                    aria-label="切换镜头"
                    onClick={() => recordingActions.switchFacing()}
                    className="flex h-9 w-9 items-center justify-center rounded-full border-0 bg-black/50 text-white"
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
                      <path d="M4 10a8 8 0 0 1 13.7-5.6L20 6.5" />
                      <path d="M20 3.5v3h-3" />
                      <path d="M20 14a8 8 0 0 1-13.7 5.6L4 17.5" />
                      <path d="M4 20.5v-3h3" />
                    </svg>
                  </button>
                )}
                <button
                  type="button"
                  aria-label="导入本地文件"
                  onClick={() => fileInputRef.current?.click()}
                  className="flex h-9 w-9 items-center justify-center rounded-full border-0 bg-black/50 text-white"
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
                    <path d="M12 16V4" />
                    <path d="M7.5 8.5L12 4l4.5 4.5" />
                    <path d="M4 16v3a1 1 0 0 0 1 1h14a1 1 0 0 0 1-1v-3" />
                  </svg>
                </button>
              </div>
            )}

            {snap.error && (
              <div className="absolute left-1/2 top-4 z-20 flex -translate-x-1/2 items-center gap-2 rounded-full bg-[#1a1a1a]/90 px-4 py-2">
                <p className="m-0 whitespace-nowrap text-sm text-white">
                  {snap.error}
                </p>
                {snap.phase === "idle" && (
                  <button
                    type="button"
                    className="border-0 bg-transparent p-0 text-sm text-white underline underline-offset-2"
                    onClick={() => recordingActions.openDevice(snap.mode)}
                  >
                    重试
                  </button>
                )}
                <button
                  type="button"
                  aria-label="关闭提示"
                  className="border-0 bg-transparent p-0 text-sm text-[#a3a3a3]"
                  onClick={() => {
                    recordingSession.error = null;
                  }}
                >
                  ×
                </button>
              </div>
            )}

            {snap.phase === "recording" && snap.mode === "video" && (
              <span className="absolute left-1/2 top-4 -translate-x-1/2 rounded-full bg-black/60 px-3 py-1 font-mono text-sm tabular-nums text-white">
                {mm}:{ss}
              </span>
            )}
          </div>

          {(snap.phase === "ready" || snap.phase === "recording") && (
            <div className="flex items-center justify-center gap-5 pb-3">
              <button
                type="button"
                disabled={snap.phase === "recording"}
                aria-pressed={countdownOn}
                onClick={() => setCountdownOn((v) => !v)}
                className={`h-9 min-w-[44px] rounded-full border border-solid px-3 text-xs tabular-nums transition-colors disabled:opacity-40 ${
                  countdownOn
                    ? "border-[#1a1a1a] bg-[#1a1a1a] text-white"
                    : "border-[#e5e5e5] bg-white text-[#737373]"
                }`}
              >
                3s
              </button>

              <button
                type="button"
                onClick={handleShutterClick}
                className="flex h-16 w-16 items-center justify-center rounded-full border border-solid border-[#1a1a1a] bg-white"
                aria-label={
                  snap.phase === "recording"
                    ? "停止录制"
                    : countdownLeft !== null
                      ? "取消倒计时"
                      : "开始录制"
                }
                aria-pressed={snap.phase === "recording"}
              >
                {snap.phase === "recording" ? (
                  <span className="h-5 w-5 rounded-sm bg-[#1a1a1a]" />
                ) : countdownLeft !== null ? (
                  <span className="font-mono text-sm tabular-nums text-[#1a1a1a]">
                    ×
                  </span>
                ) : (
                  <span className="h-8 w-8 rounded-full bg-[#1a1a1a]" />
                )}
              </button>

              <div className="w-[44px]" aria-hidden />
            </div>
          )}
        </div>

        <div className="space-y-4 border-0 border-t border-solid border-t-[#ececec] p-4 pb-6 md:w-72 md:border-l md:border-t-0 md:border-l-[#ececec]">
          <div className="grid grid-cols-2 gap-2">
            {(
              [
                ["video", "视频"],
                ["audio", "音频"],
              ] as const
            ).map(([value, label]) => (
              <button
                key={value}
                type="button"
                disabled={!["idle", "starting", "ready"].includes(snap.phase)}
                onClick={() => switchMode(value)}
                className={`flex h-14 items-center justify-center rounded-2xl border border-solid text-sm ${
                  snap.mode === value
                    ? "border-[#1a1a1a] bg-[#f7f7f7] text-[#1a1a1a]"
                    : "border-[#e5e5e5] bg-white text-[#737373]"
                }`}
              >
                {label}
              </button>
            ))}
          </div>

          {(snap.phase === "starting" || snap.phase === "ready") && (
            <div>
              <button
                type="button"
                onClick={() => setShowTuner((v) => !v)}
                aria-pressed={showTuner}
                className={`h-11 w-full rounded-full border border-solid text-sm ${
                  showTuner
                    ? "border-[#1a1a1a] bg-[#f7f7f7] text-[#1a1a1a]"
                    : "border-[#e5e5e5] bg-white text-[#737373]"
                }`}
              >
                调音
              </button>
              {showTuner && (
                <div className="mt-3">
                  <TunerPanel hideTitle />
                </div>
              )}
            </div>
          )}

          {(snap.phase === "starting" ||
            snap.phase === "ready" ||
            snap.phase === "recording") && (
            <div className="space-y-2">
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  className="flex h-11 w-11 items-center justify-center rounded-full border border-solid border-[#e5e5e5] bg-white text-lg text-[#1a1a1a]"
                  aria-label="减慢速度"
                  onClick={() => metro.setBpm(metro.bpm - 1)}
                >
                  −
                </button>
                <p className="m-0 flex-1 text-center font-mono text-2xl tabular-nums text-[#1a1a1a]">
                  {metro.bpm}
                </p>
                <button
                  type="button"
                  className="flex h-11 w-11 items-center justify-center rounded-full border border-solid border-[#e5e5e5] bg-white text-lg text-[#1a1a1a]"
                  aria-label="加快速度"
                  onClick={() => metro.setBpm(metro.bpm + 1)}
                >
                  +
                </button>
              </div>
              <input
                type="range"
                min={30}
                max={240}
                value={metro.bpm}
                className="practice-range"
                aria-label="速度"
                onChange={(event) => metro.setBpm(Number(event.target.value))}
              />
              <div className="flex justify-center">
                <button
                  type="button"
                  onClick={metro.toggle}
                  className={`flex h-11 w-11 items-center justify-center rounded-full border border-solid text-[#1a1a1a] ${
                    metro.playing
                      ? "border-[#1a1a1a] bg-[#f7f7f7]"
                      : "border-[#e5e5e5] bg-white"
                  }`}
                  aria-label={metro.playing ? "停止节拍" : "开始节拍"}
                  aria-pressed={metro.playing}
                >
                  {metro.playing ? (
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
                      <rect x="7" y="7" width="10" height="10" rx="1.5" />
                    </svg>
                  ) : (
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
                      <path d="M8 6.5L18 12L8 17.5V6.5Z" />
                    </svg>
                  )}
                </button>
              </div>
            </div>
          )}

          {previewVisible && (
            <div className="space-y-2">
              <p className="m-0 text-center font-mono text-sm tabular-nums text-[#737373]">
                {mm}:{ss}
              </p>
              <button
                type="button"
                className="h-11 w-full rounded-full border border-solid border-[#e5e5e5] bg-white text-sm text-[#1a1a1a] disabled:text-[#d0d0d0]"
                disabled={snap.phase === "uploading"}
                onClick={() => void handleSaveLocal()}
              >
                保存到本地
              </button>
              <Popconfirm
                title="丢掉这段，重新录？"
                okText="重录"
                cancelText="保留"
                onConfirm={() => recordingActions.discard()}
              >
                <button
                  type="button"
                  className="h-11 w-full rounded-full border border-solid border-[#e5e5e5] bg-white text-sm text-[#1a1a1a] disabled:text-[#d0d0d0]"
                  disabled={snap.phase === "uploading"}
                >
                  重录
                </button>
              </Popconfirm>
              <button
                type="button"
                className="h-12 w-full rounded-full border-0 bg-[#1a1a1a] text-sm text-white disabled:opacity-60"
                disabled={snap.phase === "uploading"}
                onClick={() => void handleUpload()}
              >
                {snap.phase === "uploading" ? "保存中" : "保存打卡"}
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
