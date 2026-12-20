import { useEffect, useState } from "react";
import { recordingObjectUrl } from "@/utils/practiceApi";

export function RecordingPlayer({
  id,
  kind,
  title,
}: {
  id: number;
  kind: string;
  title: string;
}) {
  const [url, setUrl] = useState<string | null>(null);

  useEffect(() => {
    let objectUrl = "";
    recordingObjectUrl(id)
      .then((next) => {
        objectUrl = next;
        setUrl(next);
      })
      .catch(() => setUrl(null));
    return () => {
      if (objectUrl) URL.revokeObjectURL(objectUrl);
    };
  }, [id]);

  if (!url) return <div className="h-24 animate-pulse bg-stone-100" />;
  if (kind === "audio") {
    return (
      <div className="border border-stone-200 p-3">
        <p className="mb-2 text-sm">{title}</p>
        <audio src={url} controls className="w-full" />
      </div>
    );
  }
  return (
    <div className="border border-stone-200">
      <video src={url} controls className="aspect-video w-full bg-black" />
      <p className="p-2 text-sm">{title}</p>
    </div>
  );
}
