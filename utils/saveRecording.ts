import { Filesystem, FilesystemDirectory } from "@capacitor/filesystem";

function blobToBase64(blob: Blob) {
  return new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onloadend = () => {
      const result = String(reader.result || "");
      resolve(result.split(",")[1] || "");
    };
    reader.onerror = () => reject(new Error("保存失败"));
    reader.readAsDataURL(blob);
  });
}

export function recordingFileName(
  mode: "video" | "audio",
  mime: string,
  stamp: string
) {
  const ext = mime.includes("mp4")
    ? mode === "audio"
      ? "m4a"
      : "mp4"
    : "webm";
  return `practice-${stamp}.${ext}`;
}

export async function saveRecordingLocally(blob: Blob, filename: string) {
  const capacitor = (
    window as Window & {
      Capacitor?: { isNativePlatform?: () => boolean };
    }
  ).Capacitor;
  if (capacitor?.isNativePlatform?.()) {
    await Filesystem.writeFile({
      path: `练琴打卡/${filename}`,
      data: await blobToBase64(blob),
      directory: FilesystemDirectory.Documents,
      recursive: true,
    });
    return;
  }

  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  link.click();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}
