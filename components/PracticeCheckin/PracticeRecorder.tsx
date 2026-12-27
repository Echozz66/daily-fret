import { message, Popconfirm } from "antd";
import { useEffect, useRef, useState } from "react";
import { useSnapshot } from "valtio";
import { TunerPanel } from "@/components/PracticeTools/TunerPanel";
import { MetronomePanel } from "@/components/PracticeTools/MetronomePanel";
import {
  recordingActions,
  recordingSession,
  type RecordingMode,
} from "@/stores/recordingSession";

type Snap = typeof recordingSession;

function Preview({
  snap,
  mm,
  ss,
  liveVisible,
  previewVisible,
  className,
}: {
  snap: Snap;
  mm: string;
  ss: string;
  liveVisible: boolean;
  previewVisible: boolean;
  className: string;
}) {
  return (
    <div
      className={`relative flex items-center justify-center overflow-hidden bg-[#1a1a1a] ${className}`}
    >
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
        <span className="absolute left-1/2 top-4 -translate-x-1/2 rounded bg-[#1a1a1a]/80 px-3 py-1 font-mono text-sm text-white">
          {mm}:{ss}
        </span>
      )}
    </div>
  );
}

export function PracticeRecorder({
  open,
  initialMode = "video",
  showMetronome = true,
  compact = false,
  onClose,
  onUploaded,
}: {
  open: boolean;
  initialMode?: RecordingMode;
  showMetronome?: boolean;
  compact?: boolean;
  onClose: () => void;
  onUploaded: () => void;
}) {
  const snap = useSnapshot(recordingSession);
  const [showTuner, setShowTuner] = useState(false);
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

  const modeButtons = (
    <div className="flex gap-1">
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
          className={`h-9 rounded-[10px] text-sm transition-colors duration-150 ${
            snap.mode === value
              ? "bg-[#1a1a1a] text-white"
              : "bg-[#f7f7f7] text-[#a3a3a3] hover:text-[#1a1a1a]"
          }`}
          aria-pressed={snap.mode === value}
        >
          <span className="block px-4">{label}</span>
        </button>
      ))}
    </div>
  );

  const tunerButton = (snap.phase === "starting" || snap.phase === "ready") && (
    <button
      type="button"
      onClick={() => setShowTuner((v) => !v)}
      aria-pressed={showTuner}
      className={`h-9 rounded-[10px] px-4 text-sm transition-colors duration-150 ${
        showTuner
          ? "bg-[#1a1a1a] text-white"
          : "bg-[#f7f7f7] text-[#a3a3a3] hover:text-[#1a1a1a]"
      }`}
    >
      调音
    </button>
  );

  const recordButton = (snap.phase === "ready" ||
    snap.phase === "recording") && (
    <button
      type="button"
      onClick={
        snap.phase === "recording"
          ? recordingActions.stop
          : recordingActions.start
      }
      className="flex h-11 w-11 items-center justify-center rounded-[12px] border border-[#ececec] bg-white transition-colors duration-150 hover:border-[#1a1a1a]"
      aria-label={snap.phase === "recording" ? "停止录制" : "开始录制"}
      aria-pressed={snap.phase === "recording"}
    >
      {snap.phase === "recording" ? (
        <span className="h-5 w-5 rounded-[3px] bg-[#e5484d]" />
      ) : (
        <span className="h-7 w-7 rounded-full bg-[#e5484d]" />
      )}
    </button>
  );

  const previewActions = previewVisible && (
    <>
      <span className="text-sm tabular-nums text-[#737373]">
        {mm}:{ss}
      </span>
      <button
        type="button"
        className="h-9 rounded-[10px] bg-[#f7f7f7] px-4 text-sm text-[#1a1a1a] disabled:text-[#d1d5db]"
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
          className="h-9 rounded-[10px] bg-[#f7f7f7] px-4 text-sm text-[#737373] disabled:text-[#d1d5db]"
          disabled={snap.phase === "uploading"}
        >
          重录
        </button>
      </Popconfirm>
      <button
        type="button"
        className="h-9 rounded-[10px] bg-[#1a1a1a] px-4 text-sm text-white disabled:opacity-60"
        disabled={snap.phase === "uploading"}
        onClick={() => void handleUpload()}
      >
        {snap.phase === "uploading" ? "保存中" : "保存打卡"}
      </button>
    </>
  );

  if (compact) {
    return (
      <div className="flex h-full flex-col bg-white text-[#1a1a1a]">
        <Preview
          snap={snap}
          mm={mm}
          ss={ss}
          liveVisible={liveVisible}
          previewVisible={previewVisible}
          className="m-3 min-h-0 flex-1 rounded-[14px]"
        />
        <div className="flex flex-wrap items-center gap-2 px-3 pb-3">
          {modeButtons}
          {tunerButton}
          {recordButton}
          {previewActions}
        </div>
        {showTuner && (snap.phase === "starting" || snap.phase === "ready") && (
          <div className="border-t border-[#ececec] px-3 py-3">
            <TunerPanel />
          </div>
        )}
      </div>
    );
  }

  return (
    <div className="flex min-h-[calc(100dvh-var(--app-header-offset)-62px)] flex-col bg-white text-[#1a1a1a] md:min-h-[calc(100dvh-var(--app-header-offset)-5.5rem)]">
      <div className="flex min-h-0 flex-1 flex-col md:flex-row">
        <div className="flex min-h-0 flex-1 flex-col">
          <Preview
            snap={snap}
            mm={mm}
            ss={ss}
            liveVisible={liveVisible}
            previewVisible={previewVisible}
            className="m-3 min-h-[220px] flex-1 rounded-[14px] md:m-4 md:min-h-[360px]"
          />
          {(snap.phase === "ready" || snap.phase === "recording") && (
            <div className="flex justify-center pb-3">
              <button
                type="button"
                onClick={
                  snap.phase === "recording"
                    ? recordingActions.stop
                    : recordingActions.start
                }
                className="flex h-16 w-16 items-center justify-center rounded-[14px] border border-[#ececec] bg-white transition-colors duration-150 hover:border-[#1a1a1a]"
                aria-label={
                  snap.phase === "recording" ? "停止录制" : "开始录制"
                }
                aria-pressed={snap.phase === "recording"}
              >
                {snap.phase === "recording" ? (
                  <span className="h-6 w-6 rounded-[3px] bg-[#e5484d]" />
                ) : (
                  <span className="h-8 w-8 rounded-full bg-[#e5484d]" />
                )}
              </button>
            </div>
          )}
        </div>
        <div className="space-y-5 p-4 pb-6 md:w-80">
          <div className="flex gap-1.5">{modeButtons}</div>
          {tunerButton && <div>{tunerButton}</div>}
          {showTuner && (snap.phase === "starting" || snap.phase === "ready") && (
            <div className="mt-3">
              <TunerPanel />
            </div>
          )}
          {(snap.phase === "starting" ||
            snap.phase === "ready" ||
            snap.phase === "recording") &&
            showMetronome && <MetronomePanel hideTitle />}
          {previewActions && (
            <div className="space-y-2">{previewActions}</div>
          )}
        </div>
      </div>
    </div>
  );
}
