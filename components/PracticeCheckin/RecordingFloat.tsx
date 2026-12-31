import { useRouter } from "next/router";
import { useCallback } from "react";
import { useSnapshot } from "valtio";
import { useRecorder } from "@/components/RecorderContext";
import { recordingActions, recordingSession } from "@/stores/recordingSession";

// 录制离开 /record 页后的跟随浮窗：计时、停止、返回
export function RecordingFloat() {
  const router = useRouter();
  const snap = useSnapshot(recordingSession);
  const { open: recorderOpen } = useRecorder();

  const attachPreview = useCallback((el: HTMLVideoElement | null) => {
    recordingActions.attachVideo(el);
  }, []);

  const active =
    snap.phase === "recording" ||
    snap.phase === "preview" ||
    snap.phase === "uploading";
  // 抽屉或 /record 页已经在展示录制画面，浮窗再挂一个视频就是第二个流
  if (!active || recorderOpen || router.pathname === "/record") return null;

  const mm = String(Math.floor(snap.seconds / 60)).padStart(2, "0");
  const ss = String(snap.seconds % 60).padStart(2, "0");

  return (
    <div
      role="button"
      tabIndex={0}
      onClick={() => void router.push("/record")}
      onKeyDown={(event) => {
        if (event.key === "Enter") void router.push("/record");
      }}
      className="fixed bottom-24 right-4 z-[900] flex cursor-pointer items-center gap-3 rounded-2xl border border-solid border-[#26251e] bg-[#26251e] p-2 pr-3 shadow-lg md:bottom-6"
    >
      {snap.phase === "recording" && snap.mode === "video" && (
        <video
          ref={attachPreview}
          muted
          playsInline
          className="h-14 w-20 rounded-xl object-cover"
          style={{ transform: "scaleX(-1)" }}
        />
      )}
      <span className="flex flex-col">
        <span className="font-mono text-sm leading-5 text-[#f7f7f4]">
          {snap.phase === "recording" ? `${mm}:${ss}` : "待保存"}
        </span>
        <span className="text-xs text-[#8a8880]">
          {snap.phase === "uploading" ? "上传中" : "点击返回录制"}
        </span>
      </span>
      {snap.phase === "recording" && (
        <button
          type="button"
          aria-label="停止录制"
          onClick={(event) => {
            event.stopPropagation();
            recordingActions.stop();
          }}
          className="flex h-9 w-9 items-center justify-center rounded-full border border-solid border-[#f7f7f4]"
        >
          <span className="h-3 w-3 rounded-sm bg-[#f54e00]" />
        </button>
      )}
    </div>
  );
}
