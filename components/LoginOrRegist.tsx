import { api } from "@/services/api";
import { appStore } from "@/stores/store";
import { applyAuthSession, resetClientSession } from "@/utils/session";
import { Button, Form, Input, Modal, message } from "antd";
import Link from "next/link";
import { useState } from "react";
import { useSnapshot } from "valtio";

function extractApiError(error: any, fallback: string): string {
  const msg = error?.response?.data?.error;
  return typeof msg === "string" && msg.trim() ? msg : fallback;
}

export const LoginOrRegist: React.FC<{
  buttonClassName?: string;
  buttonType?: "primary" | "default" | "text" | "link";
  loginLabel?: string;
  logoutLabel?: string;
  confirmLogout?: boolean;
}> = ({
  buttonClassName,
  buttonType = "primary",
  loginLabel = "登录",
  logoutLabel = "退出登录",
  confirmLogout = false,
}) => {
  const { user } = useSnapshot(appStore);
  const [visible, setVisible] = useState(false);
  const [logoutOpen, setLogoutOpen] = useState(false);
  const [loggingOut, setLoggingOut] = useState(false);
  const [validating, setValidating] = useState(false);
  const [form] = Form.useForm();

  const onFinish = async (values: { name: string; password: string }) => {
    try {
      setValidating(true);
      const res: any = await api.post("/user/login", {
        name: values.name.trim(),
        password: values.password,
      });
      await applyAuthSession({
        id: res.id,
        name: res.name,
        token: res.token,
      });
      message.success("已登录");
      form.resetFields();
      setVisible(false);
    } catch (error) {
      message.error(extractApiError(error, "用户名或密码错误"));
    } finally {
      setValidating(false);
    }
  };

  const performLogout = async () => {
    try {
      setLoggingOut(true);
      await resetClientSession();
      setLogoutOpen(false);
    } finally {
      setLoggingOut(false);
    }
  };

  return (
    <>
      {user.name ? (
        <Button
          className={buttonClassName ?? "w-full"}
          loading={loggingOut}
          type={buttonType}
          onClick={() => {
            if (confirmLogout) setLogoutOpen(true);
            else void performLogout();
          }}
        >
          {logoutLabel}
        </Button>
      ) : (
        <Button
          className={buttonClassName ?? "w-full"}
          loading={validating}
          type={buttonType}
          onClick={() => setVisible(true)}
        >
          {loginLabel}
        </Button>
      )}

      <Modal
        okButtonProps={{ loading: validating }}
        okText="登录"
        cancelText="取消"
        onOk={() => {
          form
            .validateFields()
            .then((values) => onFinish(values))
            .catch(() => undefined);
        }}
        onCancel={() => setVisible(false)}
        title="登录"
        open={visible}
        destroyOnClose
      >
        <Form
          form={form}
          layout="vertical"
          onFinish={onFinish}
          autoComplete="on"
        >
          <Form.Item
            name="name"
            label="用户名"
            rules={[{ required: true, message: "请输入用户名" }]}
          >
            <Input
              placeholder="用户名"
              autoComplete="username"
              onPressEnter={() => form.submit()}
            />
          </Form.Item>
          <Form.Item
            name="password"
            label="密码"
            rules={[{ required: true, message: "请输入密码" }]}
          >
            <Input.Password
              placeholder="密码"
              autoComplete="current-password"
              onPressEnter={() => form.submit()}
            />
          </Form.Item>
          <div className="flex items-center justify-end text-sm text-[#737373]">
            <span>没有账号？</span>
            <Link
              href="/regist"
              className="ml-1 text-[#1a1a1a] underline underline-offset-4"
              onClick={() => setVisible(false)}
            >
              去注册
            </Link>
          </div>
        </Form>
      </Modal>

      <Modal
        title="退出登录"
        open={logoutOpen}
        confirmLoading={loggingOut}
        okText="退出"
        cancelText="取消"
        onOk={() => void performLogout()}
        onCancel={() => setLogoutOpen(false)}
      >
        <p className="text-sm text-[#737373]">仅清理本机缓存，云端记录保留。</p>
      </Modal>
    </>
  );
};
