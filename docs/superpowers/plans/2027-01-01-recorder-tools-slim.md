# 调音·节拍器·录制 细条常驻 Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** 把录制抽屉里的调音器/节拍器改为一行细条常驻、点击展开，统一左边栏入口行为，空格全局控制节拍器，关抽屉自动释放调音麦克风。

**Architecture:** 展开状态收到 `RecorderContext`（`activeTool: "tuner" | "metronome" | null`）单一数据源；两个工具面板各自增加 `slim` 形态；空格快捷键在 `_app` 单点注册并复用 `MetronomeContext`。

**Tech Stack:** Next.js 14 (pages router) + React + valtio + antd + Tailwind，vitest 单测。

**Spec:** `docs/superpowers/specs/2027-01-01-recorder-tools-slim-design.md`

## Global Constraints

- 单一数据源：展开/激活状态只在 `RecorderContext.activeTool`，不再用 `tunerOpen`。
- 复用现有组件：`TunerPanel`、`MetronomePanel` 原地扩展，不新建平行组件。
- `/tuner`、`/metronome` 整页保留可访问，行为不变（`/metronome` 页保留 `compact={recorderOpen}`）。
- 录制会话 `stores/recordingSession.ts` 不改。
- 验证命令：`npx tsc --noEmit`、`npx vitest run`、`npx next build`。
- `.superpowers/` 加入 `.gitignore`。

## Review Focus

1. BPM 数字框/任意输入框聚焦时按空格不得触发节拍器 → Task 1 测试钉住。
2. 快速反复开关调音（麦克风流重复申请/释放）不报错、不残留 → Task 4 浏览器步骤验证。
3. 调音器展开状态下直接关抽屉 → 麦克风必须释放（卸载即停流）→ Task 7 浏览器验证。
4. 录制中展开/收起细条 → 录制不中断、计时不停 → Task 7 浏览器验证。
5. 空格只能注册一处（删掉 `MetronomePanel` 局部注册），否则按一次等于 toggle 两次 → Task 2 步骤 + Task 7 验证。

---

### Task 1: `utils/keyboard.ts` 输入目标守卫

**Files:**
- Create: `utils/keyboard.ts`
- Test: `test/keyboard.test.ts`

**Interfaces:**
- Produces: `isTypingTarget(target: EventTarget | null): boolean` — target 为 `INPUT | TEXTAREA | SELECT` 或 `contentEditable` 元素时返回 true。Task 2 的全局空格监听消费它。

- [ ] **Step 1: 写失败测试**

```ts
import { describe, expect, it } from "vitest";
import { isTypingTarget } from "@/utils/keyboard";

describe("isTypingTarget", () => {
  it("输入类元素返回 true", () => {
    for (const tag of ["input", "textarea", "select"]) {
      expect(isTypingTarget(document.createElement(tag))).toBe(true);
    }
  });
  it("contentEditable 返回 true", () => {
    const el = document.createElement("div");
    el.contentEditable = "true";
    expect(isTypingTarget(el)).toBe(true);
  });
  it("按钮/普通 div/body 返回 false", () => {
    expect(isTypingTarget(document.createElement("button"))).toBe(false);
    expect(isTypingTarget(document.createElement("div"))).toBe(false);
    expect(isTypingTarget(null)).toBe(false);
  });
});
```

- [ ] **Step 2: 跑测试确认失败**

Run: `npx vitest run test/keyboard.test.ts`
Expected: FAIL（模块不存在）

- [ ] **Step 3: 实现 `isTypingTarget`**

单文件单函数；判断 `target instanceof HTMLElement` 后按 tagName / isContentEditable 判定。注意 jsdom 中 `contentEditable = "true"` 后 `isContentEditable` 行为，若不生效则读属性。

- [ ] **Step 4: 跑测试确认通过**

Run: `npx vitest run test/keyboard.test.ts`
Expected: PASS

- [ ] **Step 5: Commit**

```bash
git add utils/keyboard.ts test/keyboard.test.ts
git commit -m "feat: add isTypingTarget keyboard guard util"
```

### Task 2: RecorderContext activeTool 模型 + _app 全局空格

**Files:**
- Modify: `components/RecorderContext.tsx`（整体重写，约 15 行）
- Modify: `pages/_app.tsx`（state 与 context value、closeRecorder、新增全局空格 effect）
- Consumes: Task 1 的 `isTypingTarget`

**Interfaces:**
- Produces:
  - `export type DrawerTool = "tuner" | "metronome"`
  - Context value: `{ open: boolean; activeTool: DrawerTool | null; toggleTool: (tool: DrawerTool) => void }`
  - `toggleTool` 语义：目标工具已激活 → 收为细条（activeTool=null）；否则打开抽屉并激活该工具。
  - `closeRecorder` 同时复位 `activeTool = null`（TunerPanel 随之卸载，麦克风释放）。
- 删除：`tunerOpen`、`toggleTuner`（全仓仅此三处消费：本文件、`MobileBottomBar.tsx`、`PracticeRecorder.tsx`，分别在 Task 5/6 迁移）。

- [ ] **Step 1: 重写 `components/RecorderContext.tsx`**

按 Interfaces 的形状；`useRecorder()` 不变。

- [ ] **Step 2: 改 `_app.tsx`**

- `tunerOpen` state 换成 `activeTool: DrawerTool | null`；实现 `toggleTool`；`closeRecorder` 里复位。
- context value 传 `{ open: recorderOpen, activeTool, toggleTool }`。
- 新增全局空格 effect（依赖 `metro.toggle`）：`event.code === "Space" && !event.repeat && !isTypingTarget(document.activeElement)` 时 `preventDefault()` 并 `metro.toggle()`。
- 注意 `useMetronome` 返回对象每 render 新建，effect 依赖用 `metro.toggle`（hook 内 useCallback，若依赖不稳则改依赖 `metro` 并在 effect 内调）。

- [ ] **Step 3: tsc 通过**

Run: `npx tsc --noEmit`
Expected: 仅剩 `MobileBottomBar.tsx` 与 `PracticeRecorder.tsx` 引用旧字段的报错（Task 5/6 修）。若报错超出这两处，修掉再继续。

- [ ] **Step 4: Commit（允许带两处已知报错的分中间态？——不允许）**

改为：Task 2 先不 commit，与 Task 5/6 一起在各自完成后验证。本任务仅做修改，不单独提交。

### Task 3: MetronomePanel slim 形态

**Files:**
- Modify: `components/PracticeTools/MetronomePanel.tsx`

**Interfaces:**
- Produces: `MetronomePanel({ hideTitle?, compact?, slim?, onToggle? })`
  - `slim`：一行渲染——小号播放/停止钮、BPM 数字、拍点圆点（`metro.playing ? metro.tick % metro.beats : -1` 高亮当前拍）、右侧"展开 ▸"触发 `onToggle`。
  - 非 slim 且传了 `onToggle` 时，标题行右侧渲染"收起 ▾"（抽屉内展开态用）。
  - 删除组件内 space keydown effect（全局快捷键归 Task 2）。

- [ ] **Step 1: 实现 slim 分支并删除局部空格注册**

slim 行高约 40px，样式沿用现有 token（`#1a1a1a` 实色表示当前拍，`#ececec` 未激活）。

- [ ] **Step 2: tsc 通过**

Run: `npx tsc --noEmit`
Expected: 无新增错误（`/metronome` 页用 `hideTitle compact`，不受影响）

- [ ] **Step 3: Commit**

```bash
git add components/PracticeTools/MetronomePanel.tsx
git commit -m "feat: metronome slim bar mode, drop local space shortcut"
```

### Task 4: TunerPanel slim 形态

**Files:**
- Modify: `components/PracticeTools/TunerPanel.tsx`

**Interfaces:**
- Produces: `TunerPanel({ hideTitle?, slim?, onToggle? })`
  - `slim`：一行渲染——当前音名（无读数显示 `—`）、带符号音分（如 `+3`）、弦标签（如 `4 弦`）、右侧"展开 ▸"触发 `onToggle`。麦克风检测循环不变（slim 只是少渲染）。
  - 非 slim 且传了 `onToggle` 时标题行右侧渲染"收起 ▾"。

- [ ] **Step 1: 实现 slim 分支**

复用现有 `reading` 状态；slim 行只读 `reading`，不改检测逻辑。

- [ ] **Step 2: tsc 通过**

Run: `npx tsc --noEmit`
Expected: 无新增错误（`/tuner` 页用 `hideTitle`，不受影响）

- [ ] **Step 3: Commit**

```bash
git add components/PracticeTools/TunerPanel.tsx
git commit -m "feat: tuner slim bar mode"
```

### Task 5: PracticeRecorder 集成细条

**Files:**
- Modify: `components/PracticeCheckin/PracticeRecorder.tsx`
- Consumes: Task 2 的 `activeTool/toggleTool`；Task 3/4 的 `slim/onToggle`

**Interfaces:**
- 行为契约（Task 7 据此验证）：
  - starting/ready/recording 阶段：Stage + 录制环 +（非 `/tuner` 页）调音条 +（非 `/metronome` 页）节拍器条，一屏不滚动。
  - `activeTool === "tuner"` → 渲染 `<TunerPanel onToggle={...}>` 完整面板，否则 `<TunerPanel slim onToggle={...}>`；节拍器同理。点击即 `toggleTool` 对应工具。
  - preview/uploading 阶段：维持现状（只显示预览与保存操作，不显示细条）。
  - 录制中细条保持可用（展开/收起不影响录制）。

- [ ] **Step 1: 改造**

`useRecorder()` 改取 `activeTool, toggleTool`；删掉旧 `showTuner`（基于 tunerOpen）判断；工具区由两条细条组成，展开面板插在对应细条位置。

- [ ] **Step 2: tsc 通过**

Run: `npx tsc --noEmit`
Expected: 通过（MobileBottomBar 的旧引用在 Task 6 前会报错，先在本步骤一并看，若报 `tunerOpen` 相关属预期）

- [ ] **Step 3: Commit**

```bash
git add components/PracticeCheckin/PracticeRecorder.tsx
git commit -m "feat: recorder drawer slim tool bars"
```

### Task 6: MobileBottomBar 入口统一

**Files:**
- Modify: `components/MobileBottomBar.tsx`
- Consumes: Task 2 的 `activeTool/toggleTool`

**Interfaces:**
- 行为契约：TOOLS（节拍器/调音器）在所有端都渲染为 `<button>`，点击 `toggleTool(tool)`；激活态 = `activeTool === tool`。删除 `tunerInPlace` 双轨逻辑与对应 Link 分支。首页图标不变。

- [ ] **Step 1: 改造**

`useRecorder()` 改取 `activeTool, toggleTool`；手机底栏与桌面左侧栏两处渲染走同一份逻辑。

- [ ] **Step 2: tsc 全绿**

Run: `npx tsc --noEmit`
Expected: 全仓无错误

- [ ] **Step 3: vitest 全绿**

Run: `npx vitest run`
Expected: 全部通过

- [ ] **Step 4: Commit**

```bash
git add components/MobileBottomBar.tsx pages/_app.tsx components/RecorderContext.tsx .gitignore docs/superpowers/specs/2027-01-01-recorder-tools-slim-design.md
git commit -m "feat: unify tool entries via drawer activeTool; global metronome space shortcut"
```

（`.gitignore` 本步加 `.superpowers/`。）

### Task 7: 构建 + 浏览器端到端验证 + 推送

**Files:**
- 不新建源码文件

- [ ] **Step 1: 生产构建**

Run: `npx next build`
Expected: 成功

- [ ] **Step 2: 重启本地服务器**

Run: 先确认 3000 端口占用（`netstat -ano | grep ":3000 "`），必要时 `taskkill //PID <pid> //T //F`，然后后台 `npx next start -p 3000`，`curl -s -o /dev/null -w "%{http_code}" http://localhost:3000/` 返回 200。

- [ ] **Step 3: 浏览器验证（内置浏览器，desktop-1440）**

对照 Task 5/6 行为契约逐条过：
1. 打开抽屉 → 视频画面 + 录制环 + 调音细条 + 节拍器细条一屏可见，无滚动条。
2. 点调音细条 → 展开完整调音器；再点（或点左边栏调音图标）→ 收回细条。
3. 录制中展开/收起细条 → 计时不中断。
4. 空格 → 节拍器拍点开始走动；再按 → 停止；BPM 输入框聚焦时按空格不触发。
5. 抽屉开着时点左边栏调音/节拍器图标 → 展开对应工具；关抽屉后再点图标 → 抽屉直接打开到该工具，不跳整页。
6. 调音展开状态直接关抽屉 → 麦克风释放（系统托盘/浏览器标签麦克风指示消失）。
7. 录一段短视频 → 停止 → 预览出现、自动存本地 mp4 → 删除测试文件。

- [ ] **Step 4: 提交并推送**

```bash
git add -A
git commit -m "chore: verify slim tool bars end to end" --allow-empty
git push
```

## Self-Review 记录

- Spec 覆盖：细条（T3/T4）、一屏不滚动（T5）、入口统一（T6）、全局空格（T1/T2）、关抽屉释放麦克风（T2 复位 + T7 验证）、/tuner /metronome 整页保留（T3/T4 兼容性步骤）。
- 类型一致：`DrawerTool`、`slim`、`onToggle`、`toggleTool` 全文一致。
- Review Focus 五条均已落到任务步骤。
