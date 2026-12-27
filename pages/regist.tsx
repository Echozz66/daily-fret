import { api } from "@/services/api";
import { appStore } from "@/stores/store";
import { applyAuthSession } from "@/utils/session";
import { LoginOrRegist } from "@/components/LoginOrRegist";
import { serverSideTranslations } from "next-i18next/serverSideTranslations";
import { GetStaticProps } from "next";
import Head from "next/head";
import Link from "next/link";
import { Button, Form, Input, message } from "antd";
import { useState } from "react";
import { useSnapshot } from "valtio";
import { useRouter } from "next/router";

const RegistPage: React.FC = () => {
  const { user } = useSnapshot(appStore);
  const [validating, setValidating] = useState(false);
  const [form] = Form.useForm();
  const router = useRouter();

  const onFinish = async (values: {
    name: string;
    password: string;
    confirmPassword: string;
  }) => {
    try {
      setValidating(true);
      const res: any = await api.post("/user/regist", {
        name: values.name.trim(),
        password: values.password,
      });
      await applyAuthSession({
        id: res.id,
        name: res.name,
        token: res.token,
      });
      message.success("已注册");
      void router.push("/");
    } catch (error: any) {
      const msg = error?.response?.data?.error;
      message.error(typeof msg === "string" && msg.trim() ? msg : "注册失败");
    } finally {
      setValidating(false);
    }
  };

  if (user?.name) {
    return (
      <div className="mx-auto max-w-md px-6 py-12 text-[#1a1a1a]">
        <Head>
          <title>已登录</title>
        </Head>
        <p className="mb-6 text-sm text-[#737373]">{user.name}</p>
        <Link
          href="/"
          className="inline-flex h-11 items-center justify-center rounded-full bg-[#1a1a1a] px-6 text-sm text-white"
        >
          回首页
        </Link>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-md px-6 py-10 text-[#1a1a1a] md:py-14">
      <Head>
        <title>注册</title>
      </Head>
      <h1 className="page-title mb-6 text-2xl">注册</h1>

      <Form form={form} onFinish={onFinish} layout="vertical" size="large">
        <Form.Item
          name="name"
          label="用户名"
          rules={[
            { required: true, message: "请输入用户名" },
            { min: 2, message: "至少 2 个字符" },
            { max: 20, message: "最多 20 个字符" },
            {
              pattern: /^[a-zA-Z0-9_\u4e00-\u9fa5]+$/,
              message: "仅支持字母、数字、下划线和中文",
            },
          ]}
        >
          <Input placeholder="2–20 位" autoComplete="username" />
        </Form.Item>

        <Form.Item
          name="password"
          label="密码"
          rules={[
            { required: true, message: "请输入密码" },
            { min: 6, message: "至少 6 位" },
            { max: 50, message: "最多 50 位" },
          ]}
        >
          <Input.Password placeholder="至少 6 位" autoComplete="new-password" />
        </Form.Item>

        <Form.Item
          name="confirmPassword"
          label="确认密码"
          dependencies={["password"]}
          rules={[
            { required: true, message: "请确认密码" },
            ({ getFieldValue }) => ({
              validator(_, value) {
                if (!value || getFieldValue("password") === value) {
                  return Promise.resolve();
                }
                return Promise.reject(new Error("两次密码不一致"));
              },
            }),
          ]}
        >
          <Input.Password placeholder="再次输入" autoComplete="new-password" />
        </Form.Item>

        <Form.Item className="mb-4">
          <Button
            type="primary"
            htmlType="submit"
            loading={validating}
            className="w-full"
            size="large"
          >
            注册
          </Button>
        </Form.Item>
      </Form>

      <div className="flex items-center justify-between text-sm text-[#737373]">
        <div className="inline-flex items-center gap-1">
          <span>已有账号？</span>
          <LoginOrRegist
            buttonType="link"
            loginLabel="直接登录"
            buttonClassName="!h-auto !border-0 !p-0 !text-sm !leading-none !text-[#1a1a1a]"
          />
        </div>
        <Link href="/" className="text-[#737373] hover:text-[#1a1a1a]">
          首页
        </Link>
      </div>
    </div>
  );
};

export default RegistPage;

export const getStaticProps: GetStaticProps = async ({ locale }) => ({
  props: {
    ...(await serverSideTranslations(locale ?? "zh", ["user", "common"])),
  },
});
