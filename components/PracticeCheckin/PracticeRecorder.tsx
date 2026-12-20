import { Button, Segmented, message } from "antd";
import { useCallback, useEffect, useRef, useState } from "react";
import { useMetronome } from "@/hooks/useMetronome";
import { fixMp4Duration } from "@/utils/fixMp4Duration";
import { fixWebmDuration } from "@/utils/fixWebmDuration";
import { localDateStr } from "@/utils/practiceDate";
import { uploadPracticeRecording } from "@/utils/practiceApi";

type Mode = "video" | "audio";
type Phase = "starting" | "ready" | "recording" | "preview" | "uploading";

const MAX_BYTES = 100 * 1024 * 1024;

function pickMime(mode: Mode) {
  if (typeof MediaRecorder === "undefined") return "";
  const candidates =
    mode === "video"
      ? [
          "video/mp4;codecs=avc1.42E01E,mp4a.40.2",
          "video/mp4",
          "video/webm;codecs=vp9,opus",
          "video/webm;codecs=vp8,opus",
          "video/webm",
        ]
      : ["audio/webm;codecs=opus", "audio/webm", "audio/mp4", "audio/ogg"];
  return candidates.find((type) => MediaRecorder.isTypeSupported(type)) ?? "";
}

export function PracticeRecorder({
  open,
  initialMode = "video",
  onClose,
  onUploaded,
}: {
  open: boolean;
  initialMode?: Mode;
  onClose: () => void;
  onUploaded: () => void;
}) {
  const [mode, setMode] = useState<Mode>(initialMode);
  const [phase, setPhase] = useState<Phase>("starting");
  const [error, setError] = useState<string | null>(null);
  const [seconds, setSeconds] = useState(0);
  const [blob, setBlob] = useState<Blob | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const videoRef = useRef<HTMLVideoElement>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const recorderRef = useRef<MediaRecorder | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const timerRef = useRef<number | null>(null);
  const startedAtRef = useRef(0);
  const metro = useMetronome(80);

  const stopStream = useCallback(() => {
    streamRef.current?.getTracks().forEach((track) => track.stop());
    streamRef.current = null;
  }, []);

  const clearPreview = useCallback(() => {
    setBlob(null);
    setPreviewUrl((url) => {
      if (url) URL.revokeObjectURL(url);
      return null;
    });
  }, []);

  const openDevice = useCallback(
    async (nextMode: Mode, notice?: string) => {
      if (!navigator.mediaDevices?.getUserMedia) {
        setError("这个浏览器不支持录制。");
        return;
      }
      setPhase("starting");
      setError(notice ?? null);
      stopStream();
      try {
        const stream = await navigator.mediaDevices.getUserMedia({
          video:
            nextMode === "video"
              ? { facingMode: "user", width: { ideal: 1280 } }
              : false,
          audio: {
            echoCancellation: false,
            noiseSuppression: false,
            autoGainControl: false,
          },
        });
        streamRef.current = stream;
        if (nextMode === "video" && videoRef.current) {
          videoRef.current.srcObject = stream;
          await videoRef.current.play().catch(() => undefined);
        }
        setPhase("ready");
        if (notice) setError(notice);
      } catch (err) {
        if (nextMode === "video") {
          setMode("audio");
          await openDevice("audio", "打不开相机，已改成只录音频。");
          return;
        }
        const name = err instanceof DOMException ? err.name : "";
        setError(
          name === "NotAllowedError" ? "麦克风权限被拒绝了。" : "打不开麦克风。"
        );
        setPhase("starting");
      }
    },
    [stopStream]
  );

  useEffect(() => {
    if (!open) return;
    setMode(initialMode);
    clearPreview();
    setSeconds(0);
    openDevice(initialMode);
    return () => {
      if (timerRef.current) window.clearInterval(timerRef.current);
      metro.stop();
      if (recorderRef.current && recorderRef.current.state !== "inactive") {
        try {
          recorderRef.current.stop();
        } catch {
          // already stopping
        }
      }
      stopStream();
      clearPreview();
    };
    // mode changes are handled by the switch below
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, initialMode]);

  function switchMode(next: Mode) {
    if (phase === "recording" || phase === "uploading") return;
    setMode(next);
    clearPreview();
    openDevice(next);
  }

  function startRecording() {
    const stream = streamRef.current;
    if (!stream || typeof MediaRecorder === "undefined") {
      message.error("这个浏览器不支持录制");
      return;
    }
    const mime = pickMime(mode);
    chunksRef.current = [];
    const recorder = mime
      ? new MediaRecorder(stream, { mimeType: mime })
      : new MediaRecorder(stream);
    recorderRef.current = recorder;
    startedAtRef.current = performance.now();
    recorder.ondataavailable = (event) => {
      if (event.data.size > 0) chunksRef.current.push(event.data);
    };
    recorder.onstop = () => {
      void (async () => {
        const type =
          recorder.mimeType ||
          mime ||
          (mode === "video" ? "video/webm" : "audio/webm");
        let recorded = new Blob(chunksRef.current, { type });
        const elapsed = performance.now() - startedAtRef.current;
        if (type.includes("webm"))
          recorded = await fixWebmDuration(recorded, elapsed);
        else if (type.includes("mp4"))
          recorded = await fixMp4Duration(recorded, elapsed);
        setBlob(recorded);
        setPreviewUrl(URL.createObjectURL(recorded));
        setPhase("preview");
      })();
    };
    recorder.start(1000);
    setSeconds(0);
    setPhase("recording");
    timerRef.current = window.setInterval(
      () => setSeconds((value) => value + 1),
      1000
    );
  }

  function stopRecording() {
    if (timerRef.current) window.clearInterval(timerRef.current);
    timerRef.current = null;
    metro.stop();
    if (recorderRef.current && recorderRef.current.state !== "inactive") {
      recorderRef.current.stop();
    }
  }

  async function upload() {
    if (!blob) return;
    if (blob.size > MAX_BYTES) {
      message.error("这段超过 100MB，请录短一点。");
      return;
    }
    setPhase("uploading");
    try {
      const form = new FormData();
      const ext = blob.type.includes("mp4")
        ? mode === "audio"
          ? "m4a"
          : "mp4"
        : "webm";
      form.append("file", blob, `practice-${localDateStr()}.${ext}`);
      form.append("practicedOn", localDateStr());
      form.append("durationSeconds", String(Math.max(1, seconds)));
      form.append(
        "title",
        `${localDateStr().slice(5)} ${mode === "audio" ? "练习录音" : "练习录像"}`
      );
      await uploadPracticeRecording(form);
      message.success("已保存，今天打卡成功");
      onUploaded();
      onClose();
    } catch (err) {
      message.error(err instanceof Error ? err.message : "上传失败");
      setPhase("preview");
    }
  }

  if (!open) return null;

  const mm = String(Math.floor(seconds / 60)).padStart(2, "0");
  const ss = String(seconds % 60).padStart(2, "0");

  return (
    <div className="fixed inset-0 z-50 flex flex-col bg-white">
      <div
        className="flex h-14 items-center justify-between border-b border-stone-200 px-4"
        style={{ paddingTop: "var(--safe-area-inset-top, 0px)" }}
      >
        <span className="text-lg">
          {phase === "preview" || phase === "uploading" ? "回看" : "录一段"}
        </span>
        <Button className="h-10" onClick={onClose}>
          关闭
        </Button>
      </div>
      <div className="flex min-h-0 flex-1 flex-col md:flex-row">
        <div className="relative flex min-h-[240px] flex-1 items-center justify-center bg-black">
          <video
            ref={videoRef}
            muted
            playsInline
            className={`absolute inset-0 h-full w-full object-contain ${
              mode === "video" &&
              (phase === "ready" ||
                phase === "recording" ||
                phase === "starting")
                ? ""
                : "hidden"
            }`}
          />
          {mode === "audio" && (phase === "ready" || phase === "recording") && (
            <p className="font-mono text-3xl text-white">
              {phase === "recording" ? `${mm}:${ss}` : "录音"}
            </p>
          )}
          {previewUrl &&
            (phase === "preview" || phase === "uploading") &&
            mode === "video" && (
              <video
                src={previewUrl}
                controls
                autoPlay
                playsInline
                className="absolute inset-0 h-full w-full object-contain"
              />
            )}
          {previewUrl &&
            (phase === "preview" || phase === "uploading") &&
            mode === "audio" && (
              <audio src={previewUrl} controls autoPlay className="w-4/5" />
            )}
          {error && (
            <p className="relative z-10 max-w-xs px-6 text-center text-white">
              {error}
            </p>
          )}
          {phase === "recording" && mode === "video" && (
            <span className="absolute left-1/2 top-4 -translate-x-1/2 bg-black/60 px-3 py-1 font-mono text-white">
              {mm}:{ss}
            </span>
          )}
        </div>
        <div className="space-y-4 border-t border-stone-200 p-4 pb-6 md:w-72 md:border-l md:border-t-0">
          <Segmented
            block
            value={mode}
            disabled={phase === "recording" || phase === "uploading"}
            onChange={(value) => switchMode(value as Mode)}
            options={[
              { label: "视频", value: "video" },
              { label: "音频", value: "audio" },
            ]}
          />
          {phase !== "preview" && phase !== "uploading" && (
            <div className="flex items-center justify-between gap-2">
              <span className="font-mono">{metro.bpm}</span>
              <Button
                className="h-11 w-11"
                onClick={() => metro.setBpm(metro.bpm - 1)}
              >
                -
              </Button>
              <Button
                className="h-11 w-11"
                onClick={() => metro.setBpm(metro.bpm + 1)}
              >
                +
              </Button>
              <Button
                className="h-11"
                type={metro.playing ? "primary" : "default"}
                onClick={metro.toggle}
              >
                {metro.playing ? "停" : "开"}
              </Button>
            </div>
          )}
          {phase === "ready" && (
            <Button
              type="primary"
              block
              size="large"
              className="h-12"
              onClick={startRecording}
            >
              录
            </Button>
          )}
          {phase === "recording" && (
            <Button
              danger
              block
              size="large"
              className="h-12"
              onClick={stopRecording}
            >
              停
            </Button>
          )}
          {(phase === "preview" || phase === "uploading") && (
            <div className="space-y-2">
              <p className="text-center font-mono text-sm text-gray-500">
                {mm}:{ss}
              </p>
              <Button
                block
                className="h-11"
                disabled={phase === "uploading"}
                onClick={() => {
                  clearPreview();
                  setPhase("ready");
                  const stream = streamRef.current;
                  if (mode === "video" && videoRef.current && stream) {
                    videoRef.current.srcObject = stream;
                    void videoRef.current.play().catch(() => undefined);
                  }
                }}
              >
                重录
              </Button>
              <Button
                type="primary"
                block
                className="h-12"
                loading={phase === "uploading"}
                onClick={upload}
              >
                保存
              </Button>
            </div>
          )}
          {error && (
            <Button block onClick={() => openDevice(mode)}>
              重试
            </Button>
          )}
        </div>
      </div>
    </div>
  );
}
