import { useRouter } from "next/router";
import { useSnapshot } from "valtio";
import { recordingActions, recordingSession } from "@/stores/recordingSession";

export function RecordingFloat() {
  const router = useRouter();
  const snap = useSnapshot(recordingSession);

  const active =
    snap.phase === "recording" ||
    snap.phase === "preview" ||
    snap.phase === "uploading";
  if (!active || router.pathname === "/record") return null;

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
      className="fixed bottom-24 right-4 z-[900] flex cursor-pointer items-center gap-3 rounded-2xl border border-solid border-[#1a1a1a] bg-[#1a1a1a] p-2 pr-3 md:bottom-6"
    >
      {snap.phase === "recording" && snap.mode === "video" && (
        <video
          ref={(el) => recordingActions.attachVideo(el)}
          muted
          playsInline
          className="h-14 w-20 rounded-xl object-cover"
          style={
            snap.facingMode === "user" ? { transform: "scaleX(-1)" } : undefined
          }
        />
      )}
      <span className="flex flex-col">
        <span className="font-mono text-sm leading-5 tabular-nums text-white">
          {snap.phase === "recording" ? `${mm}:${ss}` : "待保存"}
        </span>
        <span className="text-xs text-[#a3a3a3]">
          {snap.phase === "uploading" ? "保存中" : "返回录制"}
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
          className="flex h-9 w-9 items-center justify-center rounded-full border border-solid border-white bg-transparent"
        >
          <span className="h-3 w-3 rounded-sm bg-white" />
        </button>
      )}
    </div>
  );
}
