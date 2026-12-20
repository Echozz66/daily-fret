"use client";

import { Button, Progress, Typography, message, Tooltip, Radio } from "antd";
import { useSnapshot } from "valtio";
import { appStore } from "@/stores/store";
import { useTranslation } from "next-i18next";
import { useState, useEffect } from "react";
import {
  PlayCircleOutlined,
  LoadingOutlined,
  CheckCircleOutlined,
  InfoCircleOutlined,
  DownloadOutlined,
} from "@ant-design/icons";
import { soundPresets } from "@/utils/soundPresets";

const { Text } = Typography;

const ghostBtn =
  "!rounded-full !border-[#e6e5e0] !bg-transparent !text-[#26251e] hover:!border-[#26251e] hover:!text-[#26251e]";

// 共享的预设显示名称函数
const getPresetDisplayName = (key: string, t: (key: string) => string) => {
  const names: { [key: string]: string } = {
    sine: t("合成器"),
    piano: t("钢琴"),
    guitar: t("钢弦吉他"),
    "jazz-guitar": t("爵士吉他"),
    marimba: t("马林巴"),
    "8bit": t("2000s"),
  };
  return names[key] || key;
};

// 共享的预设显示名称函数
const getInstrumentDisplayName = (key: string, t: (key: string) => string) => {
  const names: { [key: string]: string } = {
    piano: t("钢琴"),
    guitar: t("吉他"),
  };
  return names[key] || key;
};

interface PresetCardProps {
  presetKey: string;
  preset: any;
  isSelected: boolean;
  onSelect: (presetKey: string) => void;
  onTest: (presetKey: string) => void;
}

type Instrument = "guitar" | "piano" | "marimba";

const PresetCard = ({
  presetKey,
  preset,
  isSelected,
  onSelect,
  onTest,
}: PresetCardProps) => {
  const { t } = useTranslation(["common"]);
  const { resourceManager } = useSnapshot(appStore);
  const [loadingStatus, setLoadingStatus] = useState<
    "idle" | "loading" | "ready" | "error"
  >("idle");
  const [loadingProgress, setLoadingProgress] = useState(0);

  const requiredResources = preset.requiredResources || [];
  const hasRequiredResources = requiredResources.length > 0;

  // 检查资源状态
  const checkResourceStatus = () => {
    if (!hasRequiredResources) {
      setLoadingStatus("ready");
      return;
    }

    const allReady = requiredResources.every((resourceId: string) => {
      const status = resourceManager.getStatus(resourceId);
      return status.ready;
    });

    const anyLoading = requiredResources.some((resourceId: string) => {
      const status = resourceManager.getStatus(resourceId);
      return status.loading;
    });

    const anyError = requiredResources.some((resourceId: string) => {
      const status = resourceManager.getStatus(resourceId);
      return status.error;
    });

    if (allReady) {
      setLoadingStatus("ready");
      setLoadingProgress(100);
    } else if (anyLoading) {
      setLoadingStatus("loading");
      // 简单的进度估算
      const readyCount = requiredResources.filter((resourceId: string) => {
        const status = resourceManager.getStatus(resourceId);
        return status.ready;
      }).length;
      setLoadingProgress((readyCount / requiredResources.length) * 100);
    } else if (anyError) {
      setLoadingStatus("error");
    } else {
      setLoadingStatus("idle");
    }
  };

  useEffect(() => {
    checkResourceStatus();
    // 定期检查状态更新
    const interval = setInterval(checkResourceStatus, 500);
    return () => clearInterval(interval);
  }, [resourceManager, requiredResources]);

  const handleLoadResources = async () => {
    if (!hasRequiredResources) return;

    try {
      setLoadingStatus("loading");
      await resourceManager.loadResources(requiredResources);
      message.success(t("资源加载成功"));
    } catch (error) {
      console.error("Failed to load resources:", error);
      message.error(t("资源加载失败"));
      setLoadingStatus("error");
    }
  };

  const getStatusIcon = () => {
    switch (loadingStatus) {
      case "loading":
        return <LoadingOutlined className="text-[#6f6d66]" />;
      case "ready":
        return <CheckCircleOutlined className="text-[#26251e]" />;
      case "error":
        return <InfoCircleOutlined className="text-[#6f6d66]" />;
      case "idle":
        return null;
      default: {
        const _exhaustive: never = loadingStatus;
        return _exhaustive;
      }
    }
  };

  const canSelect = loadingStatus === "ready";
  const canTest = loadingStatus === "ready";

  return (
    <div
      className={`flex min-w-[140px] flex-1 cursor-pointer items-center justify-between border-b border-[#e6e5e0] py-3 ${
        isSelected ? "text-[#26251e]" : "text-[#6f6d66]"
      } ${!canSelect ? "opacity-60" : ""}`}
      onClick={() => canSelect && onSelect(presetKey)}
    >
      <div className="flex items-center gap-2">
        {getStatusIcon()}
        <Text strong={isSelected}>{getPresetDisplayName(presetKey, t)}</Text>
      </div>

      <div className="flex items-center gap-2">
        {loadingStatus === "loading" && (
          <Progress
            type="circle"
            size={24}
            percent={loadingProgress}
            showInfo={false}
          />
        )}

        {loadingStatus === "idle" && hasRequiredResources && (
          <Button
            size="small"
            className={ghostBtn}
            icon={<DownloadOutlined />}
            onClick={(e) => {
              e.stopPropagation();
              handleLoadResources();
            }}
          ></Button>
        )}

        {canTest && (
          <Tooltip title={t("试听")}>
            <Button
              size="small"
              className={ghostBtn}
              icon={<PlayCircleOutlined />}
              onClick={(e) => {
                e.stopPropagation();
                onTest(presetKey);
              }}
            />
          </Tooltip>
        )}
      </div>
    </div>
  );
};

export const Preset = () => {
  const { audioPreset } = useSnapshot(appStore);
  const { t } = useTranslation(["common"]);
  const [selectedInstrument, setSelectedInstrument] =
    useState<Instrument>("piano");
  const [cacheInfo, setCacheInfo] = useState<{
    totalEntries: number;
    totalSize: number;
    oldestEntry?: number;
    newestEntry?: number;
  }>({ totalEntries: 0, totalSize: 0 });

  useEffect(() => {
    // 获取缓存信息
    const updateCacheInfo = async () => {
      try {
        const info = await appStore.resourceManager.getCacheInfo();
        setCacheInfo(info);
      } catch (error) {
        console.error("Failed to get cache info:", error);
      }
    };

    updateCacheInfo();
    const interval = setInterval(updateCacheInfo, 5000); // 每5秒更新一次
    return () => clearInterval(interval);
  }, []);

  const handlePresetSelect = (presetKey: string) => {
    appStore.audioPreset = {
      ...appStore.audioPreset,
      [selectedInstrument]: presetKey as keyof typeof soundPresets,
    };
  };

  const handlePresetTest = async (presetKey: string) => {
    try {
      // 创建临时合成器进行试听
      const { MoaTone } = await import("@/utils/MoaTone");
      const synth = new MoaTone.Synth({
        preset: presetKey as keyof typeof soundPresets,
      });
      synth.toDestination();

      // 播放一个简单的和弦
      synth.triggerAttackReleaseArpeggio(["C4", "E4", "G4"], 0.2, 1.2);
    } catch (error) {
      console.error("Failed to test preset:", error);
      message.error(t("试听失败"));
    }
  };

  const handleClearCache = async () => {
    try {
      await appStore.resourceManager.clearCache();
      message.success(t("缓存已清除"));

      // 清除缓存后，重新获取缓存信息以确保界面更新
      const updatedInfo = await appStore.resourceManager.getCacheInfo();

      setCacheInfo(updatedInfo);
    } catch (error) {
      console.error("Failed to clear cache:", error);
      message.error(t("清除缓存失败"));
    }
  };

  const formatBytes = (bytes: number) => {
    if (bytes === 0) return "0 B";
    const k = 1024;
    const sizes = ["B", "KB", "MB", "GB"];
    const i = Math.floor(Math.log(bytes) / Math.log(k));
    return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + " " + sizes[i];
  };

  return (
    <section className="border-b border-[#e6e5e0] py-5">
      <div className="mb-4">{t("音色设置")}</div>

      {/* 乐器选择 */}
      <div className="mb-2 inline-flex gap-2">
        <Radio.Group
          value={selectedInstrument}
          onChange={(e) => setSelectedInstrument(e.target.value)}
          optionType="button"
          buttonStyle="solid"
          options={[
            {
              label: getInstrumentDisplayName("piano", t),
              value: "piano",
            },
            {
              label: getInstrumentDisplayName("guitar", t),
              value: "guitar",
            },
          ]}
        ></Radio.Group>
      </div>

      <div className="mb-4 flex flex-col md:flex-row md:flex-wrap md:gap-x-8">
        {Object.entries(soundPresets).map(([presetKey, preset]) => (
          <PresetCard
            key={presetKey}
            presetKey={presetKey}
            preset={preset}
            isSelected={audioPreset[selectedInstrument] === presetKey}
            onSelect={handlePresetSelect}
            onTest={handlePresetTest}
          />
        ))}
      </div>

      <div className="flex items-center justify-between gap-3">
        <Text>
          {t("缓存大小")}: {formatBytes(cacheInfo.totalSize)}
        </Text>
        <Button
          className={ghostBtn}
          onClick={handleClearCache}
          disabled={cacheInfo.totalEntries === 0}
          size="small"
        >
          {t("清除")}
        </Button>
      </div>
    </section>
  );
};
