import { message, Popconfirm } from "antd";
import { useEffect, useRef, useState } from "react";
import { useSnapshot } from "valtio";
import { useMetronome } from "@/hooks/useMetronome";
import { TunerPanel } from "@/components/PracticeTools/TunerPanel";
import {
  recordingActions,
  recordingSession,
  type RecordingMode,
} from "@/stores/recordingSession";

export function PracticeRecorder({
  open,
  initialMode = "video",
  onClose,
  onUploaded,
}: {
  open: boolean;
  initialMode?: RecordingMode;
  onClose: () => void;
  onUploaded: () => void;
}) {
  const snap = useSnapshot(recordingSession);
  const [showTuner, setShowTuner] = useState(false);
  const metro = useMetronome(80);
  const uploadingRef = useRef(false);
  const mountedRef = useRef(true);

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
    };
  }, []);

  // 页面重挂（key={router.asPath}）后接管既有会话；
  // 没有未完成内容（ready/starting）时释放设备，不让用户对着看不见的摄像头；
  // preview/uploading 离开页面同样放掉设备，内容留在内存里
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

  // 进来直接开设备，调音不是必经之路（很多人已用手机调音器调好）；
  // 有进行中的会话（录制/预览/上传）则接管，不重开设备
  useEffect(() => {
    if (recordingSession.phase === "idle") {
      void recordingActions.openDevice(initialMode);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  if (!open) return null;

  const mm = String(Math.floor(snap.seconds / 60)).padStart(2, "0");
  const ss = String(snap.seconds % 60).padStart(2, "0");

  function switchMode(next: RecordingMode) {
    if (snap.phase === "recording" || snap.phase === "uploading") return;
    if (recordingSession.phase === "preview") recordingActions.discard();
    void recordingActions.openDevice(next);
  }

  async function handleUpload() {
    if (uploadingRef.current) return;
    uploadingRef.current = true;
    try {
      const ok = await recordingActions.upload();
      // 上传期间组件可能已卸载（用户切走），不回跳、不打扰
      if (!mountedRef.current) return;
      if (ok) {
        message.success("已保存，今天打卡成功");
        onUploaded();
        onClose();
      } else {
        message.error(recordingSession.error ?? "上传失败");
      }
    } finally {
      uploadingRef.current = false;
    }
  }

  async function handleSaveLocal() {
    try {
      await recordingActions.saveLocal();
      message.success("已保存到本地");
    } catch {
      message.error("本地保存失败");
    }
  }

  const liveVisible =
    snap.mode === "video" &&
    (snap.phase === "starting" ||
      snap.phase === "ready" ||
      snap.phase === "recording");
  const previewVisible = snap.phase === "preview" || snap.phase === "uploading";

  return (
    <div className="flex min-h-[calc(100dvh-var(--app-header-offset)-62px)] md:min-h-[calc(100dvh-var(--app-header-offset)-5.5rem)] flex-col bg-[#ffffff] text-[#1a1a1a]">
      <div className="flex min-h-0 flex-1 flex-col md:flex-row">
        <div className="flex min-h-0 flex-1 flex-col">
          <div className="relative m-3 flex min-h-[220px] flex-1 items-center justify-center overflow-hidden rounded-2xl bg-[#1a1a1a] md:m-4 md:min-h-[360px]">
            <video
              ref={(el) => recordingActions.attachVideo(el)}
              muted
              playsInline
              className={`absolute inset-0 h-full w-full object-contain ${
                liveVisible ? "" : "hidden"
              }`}
              style={{ transform: "scaleX(-1)" }}
            />
            {snap.mode === "audio" &&
              (snap.phase === "ready" || snap.phase === "recording") && (
                <div className="practice-staff flex h-28 w-4/5 items-center justify-center">
                  <p className="bg-[#1a1a1a] px-3 font-mono text-4xl text-[#ffffff]">
                    {snap.phase === "recording" ? `${mm}:${ss}` : "00:00"}
                  </p>
                </div>
              )}
            {previewVisible && snap.previewUrl && snap.mode === "video" && (
              <video
                src={snap.previewUrl}
                autoPlay
                muted
                playsInline
                className="absolute inset-0 h-full w-full object-contain"
                onClick={(event) => {
                  const media = event.currentTarget;
                  if (media.paused) void media.play();
                  else media.pause();
                }}
              />
            )}
            {previewVisible && snap.previewUrl && snap.mode === "audio" && (
              <div className="practice-staff flex h-28 w-4/5 items-center justify-center">
                <audio src={snap.previewUrl} controls className="w-4/5" />
              </div>
            )}
            {snap.phase === "starting" && !snap.error && (
              <p className="relative z-10 font-mono text-[#737373]">···</p>
            )}
            {snap.error && (
              <div className="absolute left-1/2 top-4 z-10 flex -translate-x-1/2 items-center gap-2 rounded-full bg-[#1a1a1a]/90 px-4 py-2">
                <p className="text-sm text-[#ffffff]">{snap.error}</p>
                {snap.phase === "idle" && (
                  <button
                    type="button"
                    className="text-sm text-[#1a1a1a]"
                    onClick={() => recordingActions.openDevice(snap.mode)}
                  >
                    重试
                  </button>
                )}
                <button
                  type="button"
                  aria-label="关闭提示"
                  className="text-sm text-[#737373]"
                  onClick={() => {
                    recordingSession.error = null;
                  }}
                >
                  ×
                </button>
              </div>
            )}
            {snap.phase === "recording" && snap.mode === "video" && (
              <span className="absolute left-1/2 top-4 -translate-x-1/2 rounded bg-[#1a1a1a]/80 px-3 py-1 font-mono text-sm text-[#ffffff]">
                {mm}:{ss}
              </span>
            )}
          </div>
          {(snap.phase === "ready" || snap.phase === "recording") && (
            <div className="flex justify-center pb-3">
              <button
                type="button"
                onClick={
                  snap.phase === "recording"
                    ? recordingActions.stop
                    : recordingActions.start
                }
                className="flex h-16 w-16 items-center justify-center rounded-full border border-[#1a1a1a] bg-[#ffffff]"
                aria-label={
                  snap.phase === "recording" ? "停止录制" : "开始录制"
                }
                aria-pressed={snap.phase === "recording"}
              >
                {snap.phase === "recording" ? (
                  <span className="h-5 w-5 rounded-sm bg-[#1a1a1a]" />
                ) : (
                  <span className="h-8 w-8 rounded-full bg-[#1a1a1a]" />
                )}
              </button>
            </div>
          )}
        </div>
        <div className="space-y-4 border-t border-[#e5e5e5] p-4 pb-6 md:w-72 md:border-l md:border-t-0">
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
                className={`flex h-16 items-center justify-center rounded-2xl border border-solid text-sm ${
                  snap.mode === value
                    ? "border-[#1a1a1a] bg-[#f7f7f7] text-[#1a1a1a]"
                    : "border-[#e5e5e5] bg-[#ffffff] text-[#737373]"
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
                    : "border-[#e5e5e5] text-[#737373]"
                }`}
              >
                调音
              </button>
              {showTuner && (
                <div className="mt-3">
                  <TunerPanel />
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
                  className="flex h-12 w-12 items-center justify-center rounded-2xl border border-solid border-[#e5e5e5] text-xl"
                  aria-label="减慢速度"
                  onClick={() => metro.setBpm(metro.bpm - 1)}
                >
                  −
                </button>
                <p className="flex-1 text-center font-mono text-2xl">
                  {metro.bpm}
                </p>
                <button
                  type="button"
                  className="flex h-12 w-12 items-center justify-center rounded-2xl border border-solid border-[#e5e5e5] text-xl"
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
                  className={`flex h-12 w-12 items-center justify-center rounded-2xl border border-solid text-lg ${
                    metro.playing
                      ? "border-[#1a1a1a] bg-[#f7f7f7]"
                      : "border-[#e5e5e5] bg-[#ffffff]"
                  }`}
                  aria-label={metro.playing ? "停止节拍" : "开始节拍"}
                  aria-pressed={metro.playing}
                >
                  {metro.playing ? "⏹" : "▶"}
                </button>
              </div>
            </div>
          )}
          {previewVisible && (
            <div className="space-y-2">
              <p className="text-center font-mono text-sm text-[#737373]">
                {mm}:{ss}
              </p>
              <button
                type="button"
                className="h-11 w-full rounded-full border border-solid border-[#e5e5e5] text-sm disabled:text-[#d1d5db]"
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
                  className="h-11 w-full rounded-full border border-solid border-[#e5e5e5] text-sm disabled:text-[#d1d5db]"
                  disabled={snap.phase === "uploading"}
                >
                  重录
                </button>
              </Popconfirm>
              <button
                type="button"
                className="h-12 w-full rounded-full bg-[#1a1a1a] text-sm text-[#ffffff] disabled:opacity-60"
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
