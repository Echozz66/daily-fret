import { proxy } from "valtio";
import { fixMp4Duration } from "@/utils/fixMp4Duration";
import { fixWebmDuration } from "@/utils/fixWebmDuration";
import { localDateStr } from "@/utils/practiceDate";
import { uploadPracticeRecording } from "@/utils/practiceApi";
import { recordingFileName, saveRecordingLocally } from "@/utils/saveRecording";

export type RecordingMode = "video" | "audio";
export type RecordingPhase =
  | "idle"
  | "starting"
  | "ready"
  | "recording"
  | "preview"
  | "uploading";

const VIDEO_BITS_PER_SECOND = 400_000;
const AUDIO_BITS_PER_SECOND = 96_000;

export const recordingSession = proxy<{
  mode: RecordingMode;
  phase: RecordingPhase;
  seconds: number;
  error: string | null;
  previewUrl: string | null;
  savedLocal: boolean;
}>({
  mode: "video",
  phase: "idle",
  seconds: 0,
  error: null,
  previewUrl: null,
  savedLocal: false,
});

// 设备与录制产物持有在页面之外，路由切换不受影响
let streamRef: MediaStream | null = null;
let videoEl: HTMLVideoElement | null = null;
let recorderRef: MediaRecorder | null = null;
let chunksRef: Blob[] = [];
let blobRef: Blob | null = null;
let timerRef: ReturnType<typeof setInterval> | null = null;
let startedAtRef = 0;

function pickMime(mode: RecordingMode) {
  if (typeof MediaRecorder === "undefined") return "";
  // mp4 优先：本地保存和转发到其他平台（微信等）都能直接播；
  // 老浏览器不支持 mp4 录制时落到 webm
  const candidates =
    mode === "video"
      ? [
          "video/mp4;codecs=avc1.42E01E,mp4a.40.2",
          "video/mp4",
          "video/webm;codecs=vp9,opus",
          "video/webm;codecs=vp8,opus",
          "video/webm",
        ]
      : ["audio/mp4", "audio/webm;codecs=opus", "audio/webm", "audio/ogg"];
  return candidates.find((type) => MediaRecorder.isTypeSupported(type)) ?? "";
}

function stopStream() {
  streamRef?.getTracks().forEach((track) => track.stop());
  streamRef = null;
}

function clearPreview() {
  blobRef = null;
  if (recordingSession.previewUrl) {
    URL.revokeObjectURL(recordingSession.previewUrl);
    recordingSession.previewUrl = null;
  }
}

const handleBeforeUnload = (event: BeforeUnloadEvent) => {
  event.preventDefault();
  event.returnValue = "";
};

function updateBeforeUnload() {
  if (typeof window === "undefined") return;
  const active =
    recordingSession.phase === "recording" ||
    recordingSession.phase === "preview" ||
    recordingSession.phase === "uploading";
  if (active) {
    window.addEventListener("beforeunload", handleBeforeUnload);
  } else {
    window.removeEventListener("beforeunload", handleBeforeUnload);
  }
}

async function finalizeRecording(
  recorder: MediaRecorder,
  fallbackMime: string,
  mode: RecordingMode
) {
  const type =
    recorder.mimeType ||
    fallbackMime ||
    (mode === "video" ? "video/webm" : "audio/webm");
  let recorded = new Blob(chunksRef, { type });
  // chunks 已被 Blob 拷贝持有，数组立即放掉，避免长录制内存翻倍
  chunksRef = [];
  const elapsed = performance.now() - startedAtRef;
  // 定帧只是补元数据；补不上也不应该丢掉录像本身
  try {
    if (type.includes("webm")) {
      recorded = await fixWebmDuration(recorded, elapsed);
    } else if (type.includes("mp4")) {
      recorded = await fixMp4Duration(recorded, elapsed);
    }
  } catch {
    // 用原始数据继续
  }
  blobRef = recorded;
  if (recordingSession.previewUrl) {
    URL.revokeObjectURL(recordingSession.previewUrl);
  }
  recordingSession.previewUrl = URL.createObjectURL(recorded);
  recordingSession.phase = "preview";
  updateBeforeUnload();
  // 录完即自动存一份到本地，转发和备份都不依赖手动操作；
  // 被浏览器拦住时预览态里仍可手动保存
  void recordingActions.saveLocal().catch(() => undefined);
}

export const recordingActions = {
  async openDevice(mode: RecordingMode) {
    if (
      recordingSession.phase === "recording" ||
      recordingSession.phase === "uploading"
    ) {
      return;
    }
    if (
      !navigator.mediaDevices?.getUserMedia ||
      typeof MediaRecorder === "undefined"
    ) {
      recordingSession.error = "这个浏览器不支持录制。";
      recordingSession.phase = "idle";
      return;
    }
    recordingSession.phase = "starting";
    recordingSession.error = null;
    stopStream();
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video:
          mode === "video"
            ? { facingMode: "user", width: { ideal: 1280 } }
            : false,
        audio: {
          echoCancellation: false,
          noiseSuppression: false,
          autoGainControl: false,
        },
      });
      if (recordingSession.phase !== "starting") {
        // 打开设备期间会话已被 teardown，释放刚到手的设备
        stream.getTracks().forEach((track) => track.stop());
        return;
      }
      streamRef = stream;
      recordingSession.mode = mode;
      recordingActions.attachVideo(videoEl);
      recordingSession.phase = "ready";
    } catch (err) {
      if (mode === "video") {
        await recordingActions.openDevice("audio");
        if (recordingSession.phase === "ready") {
          recordingSession.error = "打不开相机，已改成只录音频。";
        }
        return;
      }
      const name = err instanceof DOMException ? err.name : "";
      recordingSession.error =
        name === "NotAllowedError"
          ? "没有麦克风权限。请在浏览器设置里允许后重试。"
          : "打不开麦克风。请检查设备后重试。";
      recordingSession.phase = "idle";
    }
  },

  start() {
    if (
      recordingSession.phase !== "ready" ||
      !streamRef ||
      typeof MediaRecorder === "undefined"
    ) {
      return;
    }
    const mode = recordingSession.mode;
    const mime = pickMime(mode);
    chunksRef = [];
    const options: MediaRecorderOptions = mime ? { mimeType: mime } : {};
    options.audioBitsPerSecond = AUDIO_BITS_PER_SECOND;
    if (mode === "video") {
      options.videoBitsPerSecond = VIDEO_BITS_PER_SECOND;
    }
    const recorder = new MediaRecorder(streamRef, options);
    recorderRef = recorder;
    startedAtRef = performance.now();
    recorder.ondataavailable = (event) => {
      if (event.data.size > 0) chunksRef.push(event.data);
    };
    recorder.onstop = () => {
      void finalizeRecording(recorder, mime, mode);
    };
    // 设备被拔/被抢占、编码器出错时走正常停止收尾，不让状态卡在 recording
    recorder.onerror = () => recordingActions.stop();
    streamRef.getTracks().forEach((track) => {
      track.onended = () => recordingActions.stop();
    });
    recorder.start(1000);
    recordingSession.seconds = 0;
    recordingSession.error = null;
    recordingSession.savedLocal = false;
    recordingSession.phase = "recording";
    // 由时钟推导秒数：后台标签页 interval 被节流失真时不低估时长
    timerRef = setInterval(() => {
      recordingSession.seconds = Math.floor(
        (performance.now() - startedAtRef) / 1000
      );
    }, 1000);
    updateBeforeUnload();
  },

  stop() {
    if (recordingSession.phase !== "recording") return;
    if (timerRef) {
      clearInterval(timerRef);
      timerRef = null;
    }
    if (recorderRef && recorderRef.state !== "inactive") {
      recorderRef.stop();
    }
  },

  discard() {
    if (recordingSession.phase !== "preview") return;
    clearPreview();
    if (streamRef) {
      recordingSession.phase = "ready";
      updateBeforeUnload();
    } else {
      // 设备已在离页时释放，重录需要重新打开
      recordingSession.phase = "idle";
      void recordingActions.openDevice(recordingSession.mode);
    }
  },

  // 离页但保留待保存内容时调用：放掉摄像头/麦克风，blob 留在内存
  releaseStream() {
    if (recordingSession.phase === "recording") return;
    stopStream();
  },

  async upload() {
    if (recordingSession.phase !== "preview" || !blobRef) return false;
    recordingSession.phase = "uploading";
    try {
      const blob = blobRef;
      const mode = recordingSession.mode;
      const ext = blob.type.includes("mp4")
        ? mode === "audio"
          ? "m4a"
          : "mp4"
        : "webm";
      const form = new FormData();
      form.append("file", blob, `practice-${localDateStr()}.${ext}`);
      form.append("practicedOn", localDateStr());
      form.append(
        "durationSeconds",
        String(Math.max(1, recordingSession.seconds))
      );
      form.append(
        "title",
        `${localDateStr().slice(5)} ${mode === "audio" ? "练习音频" : "练习视频"}`
      );
      await uploadPracticeRecording(form);
      recordingActions.teardown();
      return true;
    } catch (err) {
      recordingSession.error = err instanceof Error ? err.message : "上传失败";
      recordingSession.phase = "preview";
      updateBeforeUnload();
      return false;
    }
  },

  async saveLocal() {
    if (!blobRef) return;
    await saveRecordingLocally(
      blobRef,
      recordingFileName(
        recordingSession.mode,
        blobRef.type,
        `${localDateStr()}-${Date.now()}`
      )
    );
    recordingSession.savedLocal = true;
  },

  attachVideo(el: HTMLVideoElement | null) {
    if (el) videoEl = el;
    else videoEl = null;
    const target = videoEl;
    if (!target || recordingSession.mode !== "video" || !streamRef) return;
    if (target.srcObject !== streamRef) {
      target.srcObject = streamRef;
    }
    if (target.paused) {
      void target.play().catch(() => undefined);
    }
  },

  teardown() {
    if (timerRef) {
      clearInterval(timerRef);
      timerRef = null;
    }
    if (recorderRef && recorderRef.state !== "inactive") {
      try {
        recorderRef.stop();
      } catch {
        // 已经在停止
      }
    }
    recorderRef = null;
    stopStream();
    clearPreview();
    recordingSession.phase = "idle";
    recordingSession.seconds = 0;
    recordingSession.error = null;
    recordingSession.savedLocal = false;
    updateBeforeUnload();
  },
};
