import { createContext, useContext } from "react";

export type DrawerTool = "tuner" | "metronome";

export const RecorderContext = createContext<{
  open: boolean;
  /** 当前在抽屉里展开的工具；null = 两条都收为细条 */
  activeTool: DrawerTool | null;
  /** 已激活再点收起，否则打开抽屉并激活该工具 */
  toggleTool: (tool: DrawerTool) => void;
}>({
  open: false,
  activeTool: null,
  toggleTool: () => {},
});

export function useRecorder() {
  return useContext(RecorderContext);
}
