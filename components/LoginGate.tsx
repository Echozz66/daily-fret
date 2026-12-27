import Link from "next/link";
import { LoginOrRegist } from "@/components/LoginOrRegist";

// 未登录时的整页引导，首页和录制页共用，别再各自摆角落按钮
export function LoginGate({ description }: { description: string }) {
  return (
    <div className="mx-auto flex min-h-[calc(100dvh-var(--app-header-offset)-6rem)] w-full max-w-xs flex-col items-center justify-center px-4 text-center">
      <h1 className="page-title text-2xl text-[#1a1a1a]">Daily Fret</h1>
      <p className="mt-3 text-sm leading-6 text-[#8a8880]">{description}</p>
      <div className="mt-8 flex w-full flex-col gap-2">
        <LoginOrRegist buttonClassName="!h-11 !w-full !rounded-full text-sm" />
        <Link
          href="/regist"
          className="inline-flex h-11 items-center justify-center rounded-full border border-[#ececec] bg-[#f7f7f7] text-sm text-[#1a1a1a]"
        >
          注册
        </Link>
      </div>
    </div>
  );
}
