import { useEffect } from "react";
import { useRouter } from "next/router";

export default function EditorRemoved() {
  const router = useRouter();
  useEffect(() => {
    router.replace("/").catch(() => undefined);
  }, [router]);
  return null;
}
