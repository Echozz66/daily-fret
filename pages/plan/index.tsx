import { useMemo, useState, useEffect } from "react";
import Head from "next/head";
import { GetStaticProps } from "next";
import { serverSideTranslations } from "next-i18next/serverSideTranslations";
import { useTranslation } from "next-i18next";
import { useSnapshot } from "valtio";
import { Capacitor } from "@capacitor/core";
import {
  planActions,
  planStore,
  ModuleType,
  ModuleGoal,
} from "@/stores/planStore";
import { requestNotificationPermissions } from "@/utils/notification";
import {
  Input,
  InputNumber,
  Select,
  Button,
  message,
  Tooltip,
  Switch,
} from "antd";
import { EditOutlined } from "@ant-design/icons";
import { useRouter } from "next/router";

const ghostBtn =
  "!rounded-full !border-[#e6e5e0] !bg-transparent !text-[#26251e] hover:!border-[#26251e] hover:!text-[#26251e]";

const modLabel: Record<ModuleType, string> = {
  "guitar.note": "指板音符",
  "guitar.interval": "指板音程",
  "sings.chord": "和弦辨认",
  "sings.interval": "音程辨认",
  "sings.melody": "旋律辨认",
  "sings.staff": "五线谱",
  "sings.progression": "和弦进行",
};

const goToModule = (router, type: ModuleType) => {
  if (type === "guitar.note")
    router.push("/guitar-practice?mod=identification");
  else if (type === "guitar.interval")
    router.push("/guitar-practice?mod=interval");
  else if (type === "sings.chord") router.push("/practice#harmony");
  else if (type === "sings.interval") router.push("/practice#interval");
  else if (type === "sings.melody") router.push("/practice#melody");
  else if (type === "sings.staff") router.push("/practice#staff-note");
  else if (type === "sings.progression")
    router.push("/practice#chord-progression");
};

const PlanPage = () => {
  const { t } = useTranslation("practice");
  const router = useRouter();
  const snap = useSnapshot(planStore);
  const [newType, setNewType] = useState<ModuleType | null>("sings.interval");
  const [newQuestions, setNewQuestions] = useState<number>(10);
  const [newAccuracy, setNewAccuracy] = useState<number>(80);
  const [isNative, setIsNative] = useState(false);

  useEffect(() => {
    setIsNative(Capacitor.getPlatform() !== "web");
  }, []);

  const editingTemplate = useMemo(() => {
    return snap.templates.find((t) => t.id === snap.currentTemplateId) || null;
  }, [snap.templates, snap.currentTemplateId]);

  return (
    <div className="mx-auto max-w-4xl px-4 pb-16 pt-4 md:px-8 md:pb-12 md:pt-8">
      <Head>
        <title>{t("练习计划")}</title>
      </Head>

      <div className="flex flex-col gap-3 border-b border-[#e6e5e0] pb-5 md:flex-row md:items-center md:justify-between">
        <div className="flex flex-wrap items-center gap-2">
          <Select
            value={snap.currentTemplateId ?? "__none__"}
            onChange={(val) => {
              if (val === "__create__") {
                planActions.addTemplate({ name: t("新模板"), modules: [] });
                const lastId =
                  planStore.templates[planStore.templates.length - 1]?.id;
                if (lastId) planActions.setSelectedTemplate(lastId);
                return;
              }
              if (val === "__none__") {
                planActions.setSelectedTemplate(null);
                return;
              }
              planActions.setSelectedTemplate(val);
            }}
            options={[
              { value: "__none__", label: t("无计划") },
              ...snap.templates.map((tItem) => ({
                value: tItem.id,
                label: (
                  <div className="flex items-center justify-between">
                    <span>{t(tItem.name)}</span>
                    <Tooltip title={t("重命名")}>
                      <EditOutlined
                        onMouseDown={(e) => {
                          e.preventDefault();
                          e.stopPropagation();
                        }}
                        onClick={(e) => {
                          e.preventDefault();
                          e.stopPropagation();
                          planActions.setSelectedTemplate(tItem.id);
                          const next = window.prompt(
                            t("输入新名称"),
                            t(tItem.name)
                          );
                          if (typeof next === "string" && next.trim()) {
                            planActions.updateTemplate(tItem.id, {
                              name: next.trim(),
                            });
                          }
                        }}
                      />
                    </Tooltip>
                  </div>
                ),
              })),
              { value: "__create__", label: t("+新模板") },
            ]}
            style={{ minWidth: 120 }}
          />
          <Button
            type="primary"
            onClick={() => {
              const tplId = snap.currentTemplateId ?? null;
              planActions.setCurrentTemplate(tplId);
              if (tplId) {
                message.success(t("计划已应用"));
              } else {
                message.success(t("已取消计划"));
              }
            }}
          >
            {t("应用")}
          </Button>
          {editingTemplate && (
            <Button
              className={ghostBtn}
              onClick={() => {
                const id = editingTemplate.id;
                planActions.removeTemplate(id);
                planActions.setSelectedTemplate(
                  planStore.templates[0]?.id || null
                );
              }}
            >
              {t("删除")}
            </Button>
          )}
        </div>
        {isNative && (
          <div className="flex items-center gap-2">
            <Switch
              checkedChildren={t("通知")}
              unCheckedChildren={t("通知")}
              checked={snap.notificationEnabled}
              onChange={async (val) => {
                if (val) {
                  await requestNotificationPermissions();
                }
                planActions.setNotificationEnabled(val);
              }}
            />
            {snap.notificationEnabled && (
              <Select
                value={snap.notificationTime}
                onChange={(val) => planActions.setNotificationTime(val)}
                options={Array.from({ length: 24 }).map((_, i) => ({
                  value: `${i.toString().padStart(2, "0")}:00`,
                  label: t("{{val}} 时", { val: i }),
                }))}
              />
            )}
          </div>
        )}
      </div>

      {editingTemplate && (
        <>
          <div className="flex flex-col gap-2 border-b border-[#e6e5e0] py-5 md:flex-row md:items-center">
            <span>{t("计划名称")}</span>
            <Input
              className="md:max-w-xs"
              value={t(editingTemplate.name)}
              onChange={(e) =>
                planActions.updateTemplate(editingTemplate.id, {
                  name: e.target.value,
                })
              }
            />
          </div>

          {editingTemplate.modules.map((m: ModuleGoal, idx) => (
            <div key={idx} className="border-b border-[#e6e5e0] py-5">
              <div className="mb-3 font-medium">{t(modLabel[m.type])}</div>
              <div className="grid grid-cols-2 gap-3 md:flex md:flex-wrap md:items-center">
                <label className="flex items-center gap-2 whitespace-nowrap">
                  <span className="shrink-0 text-sm">{t("题目数")}</span>
                  <InputNumber
                    className="w-full md:w-24"
                    min={1}
                    max={999}
                    value={m.questions}
                    onChange={(v) => {
                      const tm = editingTemplate.modules.slice();
                      tm[idx] = { ...m, questions: Number(v || 0) };
                      planActions.updateTemplate(editingTemplate.id, {
                        modules: tm,
                      });
                    }}
                  />
                </label>
                <label className="flex items-center gap-2 whitespace-nowrap">
                  <span className="shrink-0 text-sm">{t("正确率")}</span>
                  <InputNumber
                    className="w-full md:w-24"
                    min={0}
                    max={100}
                    formatter={(value) => `${value}%`}
                    parser={(value) =>
                      Number(String(value || "0").replace("%", ""))
                    }
                    value={m.accuracy}
                    onChange={(v) => {
                      const tm = editingTemplate.modules.slice();
                      tm[idx] = { ...m, accuracy: Number(v || 0) };
                      planActions.updateTemplate(editingTemplate.id, {
                        modules: tm,
                      });
                    }}
                  />
                </label>
                <div className="col-span-2 flex gap-2">
                  <Button
                    type="primary"
                    onClick={() => goToModule(router, m.type)}
                  >
                    {t("开始练习")}
                  </Button>
                  <Button
                    className={ghostBtn}
                    onClick={() =>
                      planActions.removeModuleFromTemplate(
                        editingTemplate.id,
                        idx
                      )
                    }
                  >
                    {t("删除")}
                  </Button>
                </div>
              </div>
            </div>
          ))}

          <div className="py-5">
            <div className="mb-3 font-medium">{t("新增项目")}</div>
            <div className="grid grid-cols-2 gap-3 md:flex md:flex-wrap md:items-center">
              <Select
                className="col-span-2 w-full md:w-40"
                value={newType || undefined}
                onChange={(val) => setNewType(val)}
                options={
                  [
                    {
                      value: "sings.chord",
                      label: t(modLabel["sings.chord"]),
                    },
                    {
                      value: "sings.progression",
                      label: t(modLabel["sings.progression"]),
                    },
                    {
                      value: "sings.interval",
                      label: t(modLabel["sings.interval"]),
                    },
                    {
                      value: "sings.melody",
                      label: t(modLabel["sings.melody"]),
                    },
                    {
                      value: "sings.staff",
                      label: t(modLabel["sings.staff"]),
                    },
                    {
                      value: "guitar.note",
                      label: t(modLabel["guitar.note"]),
                    },
                    {
                      value: "guitar.interval",
                      label: t(modLabel["guitar.interval"]),
                    },
                  ] as { value: ModuleType; label: string }[]
                }
              />
              <label className="flex items-center gap-2 whitespace-nowrap">
                <span className="shrink-0 text-sm">{t("题目数")}</span>
                <InputNumber
                  className="w-full md:w-24"
                  min={1}
                  max={999}
                  value={newQuestions}
                  onChange={(v) => setNewQuestions(Number(v || 1))}
                />
              </label>
              <label className="flex items-center gap-2 whitespace-nowrap">
                <span className="shrink-0 text-sm">{t("正确率")}</span>
                <InputNumber
                  className="w-full md:w-24"
                  min={0}
                  max={100}
                  formatter={(value) => `${value}%`}
                  parser={(value) =>
                    Number(String(value || "0").replace("%", ""))
                  }
                  value={newAccuracy}
                  onChange={(v) => setNewAccuracy(Number(v || 0))}
                />
              </label>
              <div className="col-span-2">
                <Button
                  type="primary"
                  onClick={() => {
                    if (!newType) return;
                    planActions.addModuleToTemplate(editingTemplate.id, {
                      type: newType,
                      questions: newQuestions,
                      accuracy: newAccuracy,
                    });
                  }}
                >
                  {t("添加")}
                </Button>
              </div>
            </div>
          </div>
        </>
      )}
    </div>
  );
};

export default PlanPage;

export const getStaticProps: GetStaticProps = async ({ locale }) => {
  return {
    props: {
      ...(await serverSideTranslations(locale ?? "zh", ["practice", "common"])),
    },
  };
};
