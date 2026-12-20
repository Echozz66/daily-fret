import { useEffect } from "react";
import { useRouter } from "next/router";

export default function TodayRedirect() {
  const router = useRouter();
  useEffect(() => {
    const record = router.query.record;
    const target =
      record === "1" || record === "video" || record === "audio"
        ? `/?record=${record}`
        : "/";
    router.replace(target).catch(() => undefined);
  }, [router]);
  return null;
}
