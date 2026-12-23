# 练习会话重构实施计划

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** 把"调音 → 节拍器+录像 → 保存打卡"重构为一条可靠顺滑的练习会话，根治 >100MB 录像丢失、体积失控、录制无法随页面切换存活、调音器读数不稳四个问题。

**Architecture:** 录像文件落盘（DB 只存元数据）+ 录制源头限码率（删除事后转码）+ valtio 全局录制会话（设备与计时器存活于页面之外）+ `_app` 级跟随浮窗 + YIN 类音高检测替换朴素自相关。

**Tech Stack:** Next.js 14 (Pages Router) · React 18 · TypeScript · valtio · antd + tailwind · MediaRecorder/getUserMedia · PGlite · vitest + jsdom

**Spec:** `docs/superpowers/specs/2026-12-23-practice-session-design.md`

## Global Constraints

- AGENTS.md：不做兼容存量数据逻辑；不做冗余兜底；单一数据源；优先复用现有技术栈；代码必须可直接用于生产。
- 码率常量：`VIDEO_BITS_PER_SECOND = 400_000`、`AUDIO_BITS_PER_SECOND = 96_000`；摄像头 `width: { ideal: 1280 }`。
- 服务端上传上限 `MAX_BYTES = 500 * 1024 * 1024`。
- 录像存储目录：`<cwd>/.data/practice-recordings/<userId>/<uuid>.<ext>`。
- 状态管理一律用 valtio（项目主流通用），不引入新依赖。
- 录制存活只承诺应用内路由切换；切出浏览器/锁屏不保证。
- 测试：`yarn test:run`（vitest，jsdom，`@` 别名指向仓库根）。

## Review Focus

1. 上传网络失败：必须停留在预览态、blob 保留、可重试（Task 4 守卫测试 + Task 5 手动验证）。
2. 录制中 `/record` → 其他页 → 返回：计时连续、画面恢复、录制未断（Task 4 单例 + Task 5 手动验证）。
3. 吉他信号含强泛音：检测不跳八度（Task 1 泛音测试）。
4. 快速重复点开始/停止：phase 守卫不产生坏状态（Task 4 测试）。
5. 未保存时关页/刷新：`beforeunload` 提示（Task 4 实现，Task 7 手动验证）。

---

### Task 1: 音高检测工具 `utils/pitchDetect.ts`

**Files:**
- Create: `utils/pitchDetect.ts`
- Test: `test/pitchDetect.test.ts`

**Interfaces:**
- Produces: `detectPitch(samples: Float32Array, sampleRate: number): { freq: number; clarity: number } | null`
  - `freq`：抛物线插值后的基频 Hz；`clarity`：0~1，1 为最纯净。
  - 无声/不可判定返回 `null`。

- [ ] **Step 1: 写失败测试**

`test/pitchDetect.test.ts`，用合成信号：
- 纯音：E2 82.41 / A2 110 / D3 146.83 / G3 196 / B3 246.94 / E4 329.63 / A4 440 Hz 正弦（48kHz，4096 采样，幅值 0.5），断言 `|freq - target| < max(1, target * 0.01)`，`clarity > 0.9`。
- 泛音信号：基频 82.41Hz + 幅值更大的二次谐波（模拟吉他），断言仍返回基频附近（钉住八度错误）。
- 全零数组 → `null`；幅值 0.001 的白噪声（RMS 低于门限）→ `null`。

- [ ] **Step 2: 跑测试确认失败**

Run: `yarn vitest run test/pitchDetect.test.ts`
Expected: FAIL（模块不存在）

- [ ] **Step 3: 实现 YIN 类算法**

RMS 门限 0.01 → 差函数 `d[tau] = Σ (x[i]-x[i+tau])²` → 累积均值归一化 CMND → 找第一个低于阈值 0.15 的 tau（取其后第一个局部极小）→ 抛物线插值细化 → `clarity = 1 - cmnd[tau]`。频率合法性范围 60~1200Hz，超出返回 `null`。

- [ ] **Step 4: 跑测试确认通过**

Run: `yarn vitest run test/pitchDetect.test.ts`
Expected: PASS

- [ ] **Step 5: Commit**

`feat: add YIN-based pitch detection utility with tests`

---

### Task 2: 调音器接入新算法

**Files:**
- Modify: `components/PracticeTools/TunerPanel.tsx`

**Interfaces:**
- Consumes: Task 1 的 `detectPitch`。

- [ ] **Step 1: 替换检测实现**

`analyser.fftSize` 2048 → 4096（缓冲同步改 4096）；删除文件内旧 `detectPitch`，改用 Task 1 的 `detectPitch`；`clarity < 0.6` 视为无读数。保留 `freqToReading` 与 UI。

- [ ] **Step 2: 加平滑**

面板内维护最近 5 次有效频率的滑动窗口，取中值后再算 `freqToReading`；连续无读数超过约 300ms 才清空显示（避免指针闪烁）。

- [ ] **Step 3: 验证**

Run: `yarn build`
Expected: 编译通过。手动：六根空弦读数稳定、低 E 不跳。

- [ ] **Step 4: Commit**

`fix: stable tuner readings via YIN detection and median smoothing`

---

### Task 3: 服务端录像落盘

**Files:**
- Modify: `pages/api/practice/recordings.ts`
- Modify: `services/practiceStore.ts:166-195`（`insertRecording`）

**Interfaces:**
- Consumes: 无。
- Produces: `insertRecording(input: { userId; practicedOn; kind; title; mime; size; durationSeconds; storageName })`（去掉 `content` 参数）。

- [ ] **Step 1: 改上传接口**

`MAX_BYTES` 改为 `500 * 1024 * 1024`；解析后把临时文件 `mkdir({ recursive: true })` + `writeFile` 到 `.data/practice-recordings/<storageName>`；调用新的 `insertRecording`（不传 content）。写文件失败时返回 500，不写 DB（避免元数据指向不存在的文件）。

- [ ] **Step 2: 改 `insertRecording`**

去掉 `content` 参数与 insert 列；`getRecording` 保持不变（既有 bytea 回退读取不动）。

- [ ] **Step 3: 验证**

Run: `yarn build`
Expected: 编译通过。手动：上传一段录像 → `.data/practice-recordings/` 出现文件 → 首页可回放。

- [ ] **Step 4: Commit**

`feat: store practice recordings on disk instead of database bytea`

---

### Task 4: 全局录制会话 `stores/recordingSession.ts`

**Files:**
- Create: `stores/recordingSession.ts`
- Test: `test/recordingSession.test.ts`

**Interfaces:**
- Produces（Task 5、6 依赖）：

```ts
export type RecordingMode = "video" | "audio";
export type RecordingPhase =
  | "idle" | "starting" | "ready" | "recording" | "preview" | "uploading";

export const recordingSession: {
  mode: RecordingMode;
  phase: RecordingPhase;
  seconds: number;
  error: string | null;
  previewUrl: string | null;
};

export const recordingActions = {
  openDevice(mode: RecordingMode): Promise<void>;
  start(): void;                  // ready → recording
  stop(): void;                   // recording → preview（内部异步定帧/生成预览）
  discard(): void;                // preview → ready
  upload(): Promise<boolean>;     // preview → uploading → idle(true) | preview(false)
  saveLocal(): Promise<void>;
  attachVideo(el: HTMLVideoElement | null): void;
  teardown(): void;               // 释放设备与 blob → idle
};
```

- [ ] **Step 1: 写守卫测试**

`vi.stubGlobal` 伪造 `MediaRecorder`、`navigator.mediaDevices.getUserMedia`（返回 `{ getTracks: () => [{ stop() {} }] }`）、`URL.createObjectURL`。断言：
- `phase !== "ready"` 时 `start()` 不改变状态；
- `phase !== "recording"` 时 `stop()` 不改变状态；
- `openDevice` 成功后 `phase === "ready"`，`start()` 后 `phase === "recording"` 且 seconds 随假定时器推进（用 `vi.useFakeTimers`）；
- `teardown()` 后回到 `idle`、`previewUrl === null`。

- [ ] **Step 2: 跑测试确认失败**

Run: `yarn vitest run test/recordingSession.test.ts`
Expected: FAIL（模块不存在）

- [ ] **Step 3: 实现 store**

从 `PracticeRecorder.tsx` 迁入并改造：`pickMime`、设备开关、`MediaRecorder`（构造带 `videoBitsPerSecond`/`audioBitsPerSecond` 常量）、`fixWebmDuration`/`fixMp4Duration` 定帧、计时 interval——全部收进模块；`MediaStream`/`MediaRecorder`/chunks/blob 用模块级 ref 持有（不进 proxy）；`attachVideo` 给任意 video 元素 `srcObject = stream` 并 `play()`；`upload` 沿用 `uploadPracticeRecording` + `upsertCheckin` 服务端逻辑（客户端只调 `uploadPracticeRecording`），失败回到 `preview` 返回 `false`；`saveLocal` 沿用 `saveRecordingLocally`；进入 `recording`/`preview` 注册 `beforeunload`（`preventDefault`），回到 `idle` 注销。

- [ ] **Step 4: 跑测试确认通过**

Run: `yarn vitest run test/recordingSession.test.ts`
Expected: PASS

- [ ] **Step 5: Commit**

`feat: add global recording session store`

---

### Task 5: `/record` 三步练习流

**Files:**
- Modify: `components/PracticeCheckin/PracticeRecorder.tsx`（重写为会话视图）
- Modify: `pages/record.tsx`（props 不变，仅确认透传）

**Interfaces:**
- Consumes: Task 4 的 `recordingSession`/`recordingActions`；`components/PracticeTools/TunerPanel` 的 `TunerPanel`。

- [ ] **Step 1: 重写 PracticeRecorder**

- 页面级 step：`"tune" | "record"`。初始：store 处于 `recording`/`preview`（从浮窗回来）→ 直接 `record`；否则 `tune`。
- tune 步：渲染 `TunerPanel` + 醒目的"直接开始"按钮 → `record` 步并 `openDevice(mode)`。
- record 步：保留现有布局（大预览、录制按钮、节拍器侧栏 `useMetronome`、录像/录音切换），设备与录制逻辑全部换成 `recordingActions`；删除 `compressRecording` 引用、客户端 MAX_BYTES 检查、停止后自动本地保存。
- 预览态：上传（成功 → `message.success` + `onUploaded`）/ 重录（`discard`）/ 保存到本地（`saveLocal`）；上传失败保持预览态（store 已保证）。
- 视频/预览元素通过 `attachVideo` 回调 ref 绑定，页面因 `key={router.asPath}` 重挂后自动重连。

- [ ] **Step 2: 验证**

Run: `yarn build`
Expected: 编译通过。手动：完整走"调音 → 跳过 → 节拍器 → 录像 → 停止 → 上传 → 首页可见"。

- [ ] **Step 3: Commit**

`feat: record page as three-step practice session (tune, record, save)`

---

### Task 6: 跟随浮窗 `RecordingFloat`

**Files:**
- Create: `components/PracticeCheckin/RecordingFloat.tsx`
- Modify: `pages/_app.tsx`（在 `<TheoryCheckinTracker />` 旁挂载）

**Interfaces:**
- Consumes: Task 4 的 `recordingSession`/`recordingActions`。

- [ ] **Step 1: 实现浮窗**

`useSnapshot(recordingSession)`；当 `phase` 为 `recording`/`preview`/`uploading` 且 `router.pathname !== "/record"` 时显示右下角浮窗：录制中显示小视频预览（`attachVideo`）+ `mm:ss` + 停止按钮（`stop`）；预览/上传中显示"待保存"芯片；点击浮窗主体 `router.push("/record")`。样式沿用现有纸墨色系（`#26251e`/`#f7f7f4`/`#f54e00`），fixed 定位，z-index 高于内容低于 message。

- [ ] **Step 2: 挂载**

`_app.tsx` 在 `<TheoryCheckinTracker />` 后加 `<RecordingFloat />`（所有页面生效，自身按路由决定是否显示）。

- [ ] **Step 3: 验证**

Run: `yarn build`
Expected: 编译通过。手动：录制中切到 `/practice` → 浮窗计时继续 → 点浮窗回 `/record` → 画面恢复。

- [ ] **Step 4: Commit**

`feat: floating recording indicator survives in-app navigation`

---

### Task 7: 清理与全量验证

**Files:**
- Delete: `utils/compressRecording.ts`
- Delete: `test/compressRecording.test.ts`
- Modify: `CHANGES.md`（追加本次变更条目）

- [ ] **Step 1: 删除转码链路**

确认全库无 `compressRecording` 引用后删除两个文件。

- [ ] **Step 2: 全量测试**

Run: `yarn test:run`
Expected: 全部通过。

- [ ] **Step 3: 构建**

Run: `yarn build`
Expected: 通过（含 migrate 脚本）。

- [ ] **Step 4: 手动验收（对照设计文档"验证"节）**

- 长录像（或用假数据模拟 >100MB）→ 上传成功 → 首页回放正常、文件在 `.data/practice-recordings/`。
- 录制中刷新页面 → beforeunload 提示。
- 上传中断网 → 停留预览可重试。
- 调音器六根空弦稳定。

- [ ] **Step 5: Commit**

`chore: remove realtime transcoding path, log practice session rework`

---

## Self-Review 结论

- **Spec coverage**：存储(→T3)、码率(→T4)、全局会话(→T4/T5/T6)、练习流(→T5)、调音器(→T1/T2)、验证(→T7)，无非目标混入。
- **Type consistency**：`recordingActions.upload(): Promise<boolean>`、`attachVideo(el: HTMLVideoElement | null): void` 在 T4 定义、T5/T6 消费，签名一致。
- **Review Focus**：1→T4/T5，2→T4/T5，3→T1，4→T4，5→T4/T7，均有落点。
