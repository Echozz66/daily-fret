import { useEffect } from "react";
import { useRouter } from "next/router";

export default function MetronomeRedirect() {
  const router = useRouter();
  useEffect(() => {
    router.replace("/tools").catch(() => undefined);
  }, [router]);
  return null;
}
