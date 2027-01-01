import { message, Popconfirm } from "antd";
import { useRouter } from "next/router";
import { useCallback, useEffect, useRef, useState } from "react";
import { useSnapshot } from "valtio";
import { TunerPanel } from "@/components/PracticeTools/TunerPanel";
import { MetronomePanel } from "@/components/PracticeTools/MetronomePanel";
import { useRecorder } from "@/components/RecorderContext";
import {
  recordingActions,
  recordingSession,
  type RecordingMode,
} from "@/stores/recordingSession";

type Snap = typeof recordingSession;

/** 手机语音备忘录那种圆环：外圈细环 + 中间实心圆；录制中中间变圆角方块。 */
function RecordRingButton({
  recording,
  onClick,
}: {
  recording: boolean;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="flex h-[72px] w-[72px] items-center justify-center rounded-full border-[3px] border-[#1a1a1a] bg-transparent transition-transform duration-150 active:scale-95"
      aria-label={recording ? "停止录制" : "开始录制"}
      aria-pressed={recording}
    >
      {recording ? (
        <span className="h-6 w-6 rounded-[6px] bg-[#e5484d]" />
      ) : (
        <span className="h-14 w-14 rounded-full bg-[#e5484d]" />
      )}
    </button>
  );
}

/** 画面区：只负责看，不放任何操作。比例跟随真实视频流，不出黑边。 */
function Stage({
  snap,
  mm,
  ss,
  liveVisible,
  previewVisible,
  aspect,
  onAspect,
  onLiveClick,
  className,
  videoKey,
}: {
  snap: Snap;
  mm: string;
  ss: string;
  liveVisible: boolean;
  previewVisible: boolean;
  aspect: number | null;
  onAspect: (aspect: number) => void;
  onLiveClick: () => void;
  className: string;
  videoKey: string;
}) {
  const attachPreview = useCallback((el: HTMLVideoElement | null) => {
    recordingActions.attachVideo(el);
  }, []);

  return (
    <div
      className={`relative flex items-center justify-center overflow-hidden bg-[#1a1a1a] ${className}`}
      style={aspect ? { aspectRatio: String(aspect) } : undefined}
    >
      <video
        key={videoKey}
        ref={attachPreview}
        muted
        playsInline
        onLoadedMetadata={(event) => {
          const media = event.currentTarget;
          if (media.videoWidth && media.videoHeight) {
            onAspect(media.videoWidth / media.videoHeight);
          }
        }}
        onClick={liveVisible ? onLiveClick : undefined}
        className={`absolute inset-0 h-full w-full object-cover ${
          liveVisible ? "cursor-zoom-in" : "hidden"
        }`}
        style={{ transform: "scaleX(-1)" }}
        title="点击放大"
      />
      {snap.mode === "audio" &&
        (snap.phase === "ready" || snap.phase === "recording") && (
          <div className="practice-staff flex h-28 w-4/5 items-center justify-center">
            <p className="bg-[#1a1a1a] px-3 font-mono text-4xl text-white">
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
          <p className="text-sm text-white">{snap.error}</p>
          {snap.phase === "idle" && (
            <button
              type="button"
              className="text-sm text-white underline"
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
        <span className="absolute left-1/2 top-4 z-10 -translate-x-1/2 rounded bg-[#1a1a1a]/80 px-3 py-1 font-mono text-sm text-white">
          {mm}:{ss}
        </span>
      )}
    </div>
  );
}

/** 点一下画面：放大成镜子（不关抽屉、不停节拍器）；再点全屏才占满屏幕。 */
function MirrorOverlay({
  snap,
  mm,
  ss,
  aspect,
  onClose,
}: {
  snap: Snap;
  mm: string;
  ss: string;
  aspect: number | null;
  onClose: () => void;
}) {
  const boxRef = useRef<HTMLDivElement | null>(null);
  const ratio = aspect ?? 16 / 9;

  const attachMirror = useCallback((el: HTMLVideoElement | null) => {
    if (el) recordingActions.attachVideo(el);
  }, []);

  const toggleFullscreen = () => {
    const box = boxRef.current;
    if (!box) return;
    if (document.fullscreenElement) {
      void document.exitFullscreen();
    } else {
      void box.requestFullscreen?.();
    }
  };

  const overlayButton =
    "rounded-full bg-white/10 px-4 py-2 text-sm text-white backdrop-blur transition-colors duration-150 hover:bg-white/25";

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/85"
      onClick={onClose}
    >
      <div
        ref={boxRef}
        className="relative max-h-[86vh] overflow-hidden rounded-[14px] bg-black"
        style={{
          aspectRatio: String(ratio),
          width: `min(1100px, 94vw, ${Math.round(86 * ratio)}vh)`,
        }}
        onClick={(event) => event.stopPropagation()}
      >
        <video
          ref={attachMirror}
          muted
          playsInline
          className="h-full w-full object-cover"
          style={{ transform: "scaleX(-1)" }}
        />
        {snap.phase === "recording" && (
          <span className="absolute left-4 top-4 rounded bg-[#1a1a1a]/80 px-3 py-1 font-mono text-sm text-white">
            {mm}:{ss}
          </span>
        )}
        {snap.phase === "recording" && (
          <button
            type="button"
            aria-label="停止录制"
            onClick={recordingActions.stop}
            className="absolute bottom-5 left-1/2 flex h-14 w-14 -translate-x-1/2 items-center justify-center rounded-full border-[3px] border-white/90 transition-transform duration-150 active:scale-95"
          >
            <span className="h-5 w-5 rounded-[5px] bg-[#e5484d]" />
          </button>
        )}
        <div className="absolute right-3 top-3 flex gap-2">
          <button
            type="button"
            className={overlayButton}
            onClick={toggleFullscreen}
          >
            全屏
          </button>
          <button
            type="button"
            aria-label="缩小"
            className={overlayButton}
            onClick={onClose}
          >
            收起
          </button>
        </div>
      </div>
    </div>
  );
}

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
  const { activeTool, toggleTool } = useRecorder();
  const router = useRouter();
  // 抽屉工具与当前页是同一个东西时，让位给页面，避免屏上出现两个
  const showTuner = router.pathname !== "/tuner";
  const showMetronome = router.pathname !== "/metronome";
  const [aspect, setAspect] = useState<number | null>(null);
  const [enlarged, setEnlarged] = useState(false);
  const uploadingRef = useRef(false);
  const mountedRef = useRef(true);

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
    };
  }, []);

  useEffect(() => {
    return () => {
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
  const liveVisible =
    snap.mode === "video" &&
    (snap.phase === "starting" ||
      snap.phase === "ready" ||
      snap.phase === "recording");
  const previewVisible = snap.phase === "preview" || snap.phase === "uploading";
  const canSwitchMode = ["idle", "starting", "ready"].includes(snap.phase);
  const mirrorVisible = enlarged && liveVisible;

  function switchMode(next: RecordingMode) {
    if (!canSwitchMode) return;
    void recordingActions.openDevice(next);
  }

  async function handleUpload() {
    if (uploadingRef.current) return;
    uploadingRef.current = true;
    try {
      const ok = await recordingActions.upload();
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

  const secondaryButton =
    "h-11 rounded-full bg-[#f7f7f7] text-sm text-[#1a1a1a] transition-colors duration-150 hover:bg-[#ececec] disabled:text-[#d1d5db]";

  return (
    <div className="flex h-full min-h-[calc(100dvh-var(--app-header-offset)-8rem)] flex-col bg-white text-[#1a1a1a]">
      <Stage
        snap={snap}
        mm={mm}
        ss={ss}
        liveVisible={liveVisible}
        previewVisible={previewVisible}
        aspect={aspect}
        onAspect={setAspect}
        onLiveClick={() => setEnlarged(true)}
        className="m-3 mx-auto aspect-video max-h-[55vh] min-h-[200px] w-[calc(100%-1.5rem)] max-w-5xl rounded-[14px]"
        videoKey={String(mirrorVisible)}
      />

      {mirrorVisible && (
        <MirrorOverlay
          snap={snap}
          mm={mm}
          ss={ss}
          aspect={aspect}
          onClose={() => setEnlarged(false)}
        />
      )}

      <div className="mx-auto flex w-full max-w-md flex-col px-4 pb-5">
        {(snap.phase === "starting" ||
          snap.phase === "ready" ||
          snap.phase === "recording") && (
          <>
            <div className="flex items-center justify-center gap-4 py-3">
              {snap.phase === "recording" && (
                <span className="font-mono text-sm tabular-nums text-[#737373]">
                  {mm}:{ss}
                </span>
              )}
              <RecordRingButton
                recording={snap.phase === "recording"}
                onClick={
                  snap.phase === "recording"
                    ? recordingActions.stop
                    : recordingActions.start
                }
              />
              {snap.phase === "recording" && (
                <span className="w-10" aria-hidden />
              )}
            </div>

            {snap.phase !== "recording" && (
              <div className="flex items-center justify-center gap-2 pb-3">
                {(
                  [
                    ["video", "视频"],
                    ["audio", "音频"],
                  ] as const
                ).map(([value, label]) => (
                  <button
                    key={value}
                    type="button"
                    disabled={!canSwitchMode}
                    onClick={() => switchMode(value)}
                    aria-pressed={snap.mode === value}
                    className={`h-9 rounded-[10px] px-4 text-sm transition-colors duration-150 ${
                      snap.mode === value
                        ? "bg-[#1a1a1a] text-white"
                        : "bg-[#f7f7f7] text-[#a3a3a3] hover:text-[#1a1a1a]"
                    }`}
                  >
                    {label}
                  </button>
                ))}
              </div>
            )}

            {showTuner && (
              <div className="border-t border-[#ececec] px-1">
                <TunerPanel
                  hideTitle
                  slim={activeTool !== "tuner"}
                  onToggle={() => toggleTool("tuner")}
                />
              </div>
            )}

            {showMetronome && (
              <div className="border-t border-[#ececec] px-1">
                <MetronomePanel
                  hideTitle
                  compact
                  slim={activeTool !== "metronome"}
                  onToggle={() => toggleTool("metronome")}
                />
              </div>
            )}
          </>
        )}

        {previewVisible && (
          <div className="flex flex-col gap-2 py-3">
            <p className="text-center font-mono text-sm tabular-nums text-[#737373]">
              {mm}:{ss}
            </p>
            <button
              type="button"
              className="h-12 w-full rounded-full bg-[#1a1a1a] text-sm text-white transition-opacity duration-150 disabled:opacity-60"
              disabled={snap.phase === "uploading"}
              onClick={() => void handleUpload()}
            >
              {snap.phase === "uploading" ? "保存中" : "保存打卡"}
            </button>
            <div className="flex gap-2">
              {snap.savedLocal ? (
                <p className="flex flex-1 items-center justify-center text-sm text-[#a3a3a3]">
                  已自动存到本地
                </p>
              ) : (
                <button
                  type="button"
                  className={`${secondaryButton} flex-1`}
                  disabled={snap.phase === "uploading"}
                  onClick={() => void handleSaveLocal()}
                >
                  保存到本地
                </button>
              )}
              <Popconfirm
                title="丢掉这段，重新录？"
                okText="重录"
                cancelText="保留"
                onConfirm={() => recordingActions.discard()}
              >
                <button
                  type="button"
                  className={`${secondaryButton} flex-1 text-[#737373]`}
                  disabled={snap.phase === "uploading"}
                >
                  重录
                </button>
              </Popconfirm>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
