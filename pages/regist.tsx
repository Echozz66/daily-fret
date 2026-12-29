import { StateContext } from "@/pages/_app";
import { api } from "@/services/api";
import { apiState } from "@/services/state";
import { useTranslation } from "next-i18next";
import { serverSideTranslations } from "next-i18next/serverSideTranslations";
import { GetStaticProps } from "next";
import Head from "next/head";
import { Button, Form, Input, message } from "antd";
import { pick } from "lodash";
import { useContext, useState } from "react";
import { useSnapshot } from "valtio";
import { clearLocalAutoLoginSkip } from "@/utils/localAuth";
import { useRouter } from "next/router";
import Link from "next/link";

const RegistPage: React.FC = () => {
  const { t } = useTranslation("user");
  const state = useContext(StateContext);
  const { user } = useSnapshot(state);
  const [validating, setValidating] = useState(false);
  const [form] = Form.useForm();
  const router = useRouter();

  const onFinish = async (values: any) => {
    try {
      setValidating(true);

      const res = await api.post("/user/regist", values);
      state.user = pick(res, ["name", "id", "token"]);
      apiState.authToken = res.token;
      message.success(t("注册成功，正在跳转..."));
      localStorage.setItem("auth", JSON.stringify(res));
      clearLocalAutoLoginSkip();

      // 注册成功后跳转到首页
      setTimeout(() => {
        router.push("/");
      }, 1000);
    } catch (e) {
      message.error("注册失败，请检查用户名或密码");
    } finally {
      setValidating(false);
    }
  };

  // 如果已登录，显示提示信息
  if (user?.name) {
    return (
      <div className="mx-auto max-w-md px-4 py-10">
        <Head>
          <title>{t("您已登录")}</title>
        </Head>
        <h1 className="page-title mb-2 text-2xl">{t("您已登录")}</h1>
        <p className="mb-6 text-[#6f6d66]">
          {t("当前用户")}：{user.name}
        </p>
        <Link legacyBehavior href="/">
          <Button type="primary" size="large">
            {t("返回首页")}
          </Button>
        </Link>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-md px-4 py-8 md:py-12">
      <Head>
        <title>{t("注册")}</title>
      </Head>
      <h1 className="page-title mb-6 text-2xl">{t("注册")}</h1>

      <Form form={form} onFinish={onFinish} layout="vertical" size="large">
        <Form.Item
          name="name"
          label={t("用户名")}
          rules={[
            { required: true, message: t("请输入用户名") },
            { min: 2, message: t("用户名至少2个字符") },
            { max: 20, message: t("用户名最多20个字符") },
            {
              pattern: /^[a-zA-Z0-9_\u4e00-\u9fa5]+$/,
              message: t("用户名只能包含字母、数字、下划线和中文"),
            },
          ]}
        >
          <Input placeholder={t("请输入用户名")} />
        </Form.Item>

        <Form.Item
          name="password"
          label={t("密码")}
          rules={[
            { required: true, message: t("请输入密码") },
            { min: 6, message: t("密码至少6个字符") },
            { max: 50, message: t("密码最多50个字符") },
          ]}
        >
          <Input.Password placeholder={t("请输入密码")} />
        </Form.Item>

        <Form.Item
          name="confirmPassword"
          label={t("确认密码")}
          dependencies={["password"]}
          rules={[
            { required: true, message: t("请确认密码") },
            ({ getFieldValue }) => ({
              validator(_, value) {
                if (!value || getFieldValue("password") === value) {
                  return Promise.resolve();
                }
                return Promise.reject(new Error(t("两次输入的密码不一致")));
              },
            }),
          ]}
        >
          <Input.Password placeholder={t("请再次输入密码")} />
        </Form.Item>

        <Form.Item>
          <Button
            type="primary"
            htmlType="submit"
            loading={validating}
            className="w-full"
            size="large"
          >
            {validating ? t("注册中...") : t("立即注册")}
          </Button>
        </Form.Item>
      </Form>
    </div>
  );
};

export default RegistPage;

export const getStaticProps: GetStaticProps = async ({ locale }) => {
  return {
    props: {
      ...(await serverSideTranslations(locale ?? "zh", ["user", "common"])),
    },
  };
};
