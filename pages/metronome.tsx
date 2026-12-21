import { useEffect } from "react";
import { useRouter } from "next/router";
import { GetStaticProps } from "next";
import { serverSideTranslations } from "next-i18next/serverSideTranslations";

export default function MetronomeRedirect() {
  const router = useRouter();
  useEffect(() => {
    router.replace("/tools").catch(() => undefined);
  }, [router]);
  return null;
}

export const getStaticProps: GetStaticProps = async ({ locale }) => ({
  props: {
    ...(await serverSideTranslations(locale ?? "zh", ["common"])),
  },
});
