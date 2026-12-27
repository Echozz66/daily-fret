import { Button, Card, Input, Radio, Select, Tooltip, Modal } from "antd";
import { QuestionCircleOutlined, SettingOutlined } from "@ant-design/icons";
import { useEffect, useRef, useState } from "react";
import { proxy, subscribe, useSnapshot } from "valtio";
import { useTranslation } from "next-i18next";
import _ from "lodash";
import styles from "./index.module.scss";
import classNames from "classnames";
import { useIsMobile } from "@/hooks/useIsMobile";

import AbcStaffNotation from "@/components/StaffNotation";
import { planActions, planStore } from "@/stores/planStore";

const commonStyles = {
  body: {
    paddingBottom: 24,
  },
  title: {
    overflow: "visible",
    flexShrink: 0,
    marginRight: 8,
  },
};

export const CorrectStatus = ({ all, pass }) => {
  const { t } = useTranslation("practice");
  const percentage = (pass / (all || 1)) * 100;
  return (
    <span className={classNames("text-sm", styles["correct-status"])}>
      <span>{t("共{all}个问题，正确率").replace("{all}", all)} </span>
      <span>{percentage.toFixed(0)}%</span>
    </span>
  );
};

// 通用练习状态管理Hook
export const usePracticeState = (
  defaultConfig,
  localStorageKey,
  persistKeys
) => {
  const [state] = useState(proxy(defaultConfig()));
  const synthRef = useRef(null);

  useEffect(() => {
    const savedData = JSON.parse(localStorage.getItem(localStorageKey)) ?? {};

    // 兜底处理：确保关键数据有效
    if (localStorageKey === "PRACTICE_INTERVAL_CONFIG") {
      if (
        !savedData.intervals ||
        !Array.isArray(savedData.intervals) ||
        savedData.intervals.length === 0
      ) {
        savedData.intervals = [3, 4]; // 默认小三度和大三度
      }
    }
    if (localStorageKey === "PRACTICE_HARMONY_CONFIG") {
      if (
        !savedData.chords ||
        !Array.isArray(savedData.chords) ||
        savedData.chords.length === 0
      ) {
        savedData.chords = ["m", "M"]; // 默认小调和大调
      }
    }
    if (localStorageKey === "PRACTICE_MELODY_CONFIG") {
      if (
        !savedData.scales ||
        !Array.isArray(savedData.scales) ||
        savedData.scales.length === 0
      ) {
        savedData.scales = ["ionian"]; // 默认自然大调
      }
    }

    Object.assign(state, savedData);

    const off = subscribe(state, () => {
      localStorage.setItem(
        localStorageKey,
        JSON.stringify(_.pick(state, persistKeys))
      );
    });

    return () => off();
  }, []);

  const resetStats = () => {
    state.pass = 0;
    state.all = 0;
  };

  return { state, synthRef, resetStats };
};

export const usePlanProgressTracker = (moduleType, state) => {
  useEffect(() => {
    const off = subscribe(state, () => {
      if (!planStore.currentPlanId) return;

      const plan = planStore.plans.find(
        (p) => p.id === planStore.currentPlanId
      );

      const progress = plan?.progress?.[moduleType];
      if (progress?.completed) {
        // 如果是今天完成的，不再记录
        const today = new Date().toDateString();
        const completedDate = progress.completedAt
          ? new Date(progress.completedAt).toDateString()
          : "";
        if (today === completedDate) return;
      }

      planActions.recordProgress(moduleType, state.all || 0, state.pass || 0);
    });
    return () => off();
  }, [moduleType, state]);
};

// 通用练习组件
export const PracticeComponent = ({
  title,
  imageSrc = undefined,
  imageAlt = undefined,
  state,
  onPlay = undefined,
  onNewQuestion,
  renderOptions,
  answerTip = undefined,
  renderExtra,
  getCorrectAnswer,
  getCurrentAnswer,
  onAnswerChange,
  onOptionPlay = undefined,
  isVerticalRadio = false,
  customTitle = undefined,
  getStaffNotationData = undefined,
  staffNotationWidth = 96,
  renderAnswerExtra = undefined,
  splitOptions = true,
}) => {
  const { t, i18n } = useTranslation("practice");
  const locale = i18n.language;
  const { all, pass, current } = useSnapshot(state);
  const [settingsVisible, setSettingsVisible] = useState(false);
  const mobile = useIsMobile();
  const correctAnswer = getCorrectAnswer();
  const currentAnswer = getCurrentAnswer();

  const isCorrect = correctAnswer === currentAnswer;
  const hasAnswered =
    currentAnswer !== null &&
    currentAnswer !== undefined &&
    currentAnswer !== "" &&
    currentAnswer !== 0;
  return (
    <div className={classNames("flex flex-col", styles["practice-single"])}>
      <Card
        className="w-full border-none"
        styles={commonStyles}
        headStyle={{
          paddingBottom: 12,
        }}
        title={
          <span>
            <span>{title} </span>
            <CorrectStatus all={all} pass={pass}></CorrectStatus>
          </span>
        }
        extra={
          mobile ? (
            <Button
              className="h-10 w-10"
              icon={<SettingOutlined />}
              onClick={() => setSettingsVisible(true)}
            ></Button>
          ) : null
        }
      >
        <div className="w-full">
          {!mobile && renderExtra ? (
            <div className={styles["practice-settings"]}>{renderExtra()}</div>
          ) : null}
          {current && Object.keys(current).length > 0 ? (
            <div className="flex w-full flex-col items-center gap-4">
              {onPlay && (
                <Button type="primary" className="h-11 w-48" onClick={onPlay}>
                  {t("播放")}
                </Button>
              )}
              {customTitle || (
                <h2>
                  {title === "和弦辨认"
                    ? t("选择你听到的和弦")
                    : title === "音程辨认"
                      ? t("选择你听到的音程")
                      : t("选择你听到的{title}").replace(
                          "{title}",
                          title.replace("辨认", "")
                        )}
                </h2>
              )}
              <Radio.Group
                value={currentAnswer}
                className={classNames("w-full", {
                  [styles.checkbox]: true,
                  [styles["checkbox--vertical"]]: isVerticalRadio,
                  [styles["checkbox--wrong"]]: hasAnswered && !isCorrect,
                  [styles["checkbox--right"]]: hasAnswered && isCorrect,
                  [styles["checkbox--split"]]: splitOptions,
                })}
                onChange={(e) => {
                  if (!hasAnswered) {
                    onAnswerChange(e.target.value);
                    if (e.target.value === correctAnswer) {
                      state.pass += 1;
                    }
                  }
                }}
              >
                {renderOptions(hasAnswered, onOptionPlay)}
              </Radio.Group>
              {hasAnswered ? (
                <div className="text-center">
                  {isCorrect ? (
                    <div className={styles["answer-status"]}>
                      {t("✓ 回答正确！")}
                    </div>
                  ) : (
                    <div className={styles["answer-status-wrong"]}>
                      {t("✗ 回答错误，正确答案已标出")}
                    </div>
                  )}
                  {renderAnswerExtra ? renderAnswerExtra(correctAnswer) : null}
                  {getStaffNotationData && (
                    <div
                      className="m-auto mb-4"
                      style={{
                        width: staffNotationWidth,
                      }}
                    >
                      <AbcStaffNotation
                        str={getStaffNotationData(correctAnswer).abcNotation}
                        concise={true}
                      />
                    </div>
                  )}
                  <Button
                    type="primary"
                    className="h-11 w-48"
                    onClick={() => {
                      onNewQuestion();
                      if (onPlay) {
                        onPlay();
                      }
                    }}
                  >
                    {t("下一题")}
                  </Button>
                </div>
              ) : null}
            </div>
          ) : null}
        </div>
      </Card>
      {mobile && (
        <Modal
          title={t("设置")}
          open={settingsVisible}
          footer={null}
          onCancel={() => setSettingsVisible(false)}
          destroyOnClose
          className={styles["practice-settings-modal"]}
        >
          <div
            className={classNames(
              "space-y-4 py-1",
              styles["practice-settings"]
            )}
          >
            {renderExtra()}
          </div>
        </Modal>
      )}
    </div>
  );
};

// 根音选择组件（纯音名胶囊点选）
export const RootInput = ({ value, onChange, tooltip }) => {
  const { t } = useTranslation("practice");
  const noteList = [
    "",
    "C",
    "C#",
    "D",
    "D#",
    "E",
    "F",
    "F#",
    "G",
    "G#",
    "A",
    "A#",
    "B",
  ];
  const current = String(value || "")
    .trim()
    .replace(/\d+$/, "");
  return (
    <div className="flex flex-wrap items-center gap-1.5">
      <span className="mr-1 text-xs text-[#737373]">
        {t("根音")}{" "}
        {tooltip && (
          <Tooltip title={tooltip}>
            <QuestionCircleOutlined />
          </Tooltip>
        )}
      </span>
      {noteList.map((n) => {
        const active = n === "" ? !current : current === n;
        return (
          <button
            key={n || "random"}
            type="button"
            onClick={() => onChange(n)}
            className={`h-7 rounded-full border-0 px-2.5 text-xs transition-colors ${
              active
                ? "bg-[#1a1a1a] text-white"
                : "bg-[#f7f7f7] text-[#737373] hover:text-[#1a1a1a]"
            }`}
          >
            {n || "随机"}
          </button>
        );
      })}
    </div>
  );
};

// 多选下拉组件
export const MultiSelect = ({
  label,
  value,
  onChange,
  options,
  className = "w-auto",
  ...others
}) => {
  const handleChange = (val) => {
    // 确保至少保留一个选项
    if (val.length === 0) {
      return;
    }
    onChange([...val]);
  };

  return (
    <span className="flex-col flex md:inline-block">
      {label}{" "}
      <Select
        virtual={false}
        popupMatchSelectWidth={false}
        showSearch={false}
        className={className}
        mode="multiple"
        onChange={handleChange}
        options={options}
        value={value}
        removeIcon={value.length <= 1 ? null : undefined}
        {...others}
      />
    </span>
  );
};
