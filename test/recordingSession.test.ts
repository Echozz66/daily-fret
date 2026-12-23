import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@/utils/fixWebmDuration", () => ({
  fixWebmDuration: vi.fn(async (blob: Blob) => blob),
}));
vi.mock("@/utils/fixMp4Duration", () => ({
  fixMp4Duration: vi.fn(async (blob: Blob) => blob),
}));

import { recordingActions, recordingSession } from "@/stores/recordingSession";

class FakeMediaRecorder {
  static instances: FakeMediaRecorder[] = [];
  static isTypeSupported() {
    return true;
  }
  state = "inactive";
  mimeType = "video/webm";
  ondataavailable: ((event: { data: Blob }) => void) | null = null;
  onstop: (() => void) | null = null;
  constructor(
    public stream: unknown,
    public options?: { videoBitsPerSecond?: number }
  ) {
    FakeMediaRecorder.instances.push(this);
  }
  start() {
    this.state = "recording";
  }
  stop() {
    this.state = "inactive";
    this.onstop?.();
  }
}

function fakeStream() {
  return { getTracks: () => [{ stop: vi.fn() }] };
}

function stubDevices() {
  Object.defineProperty(navigator, "mediaDevices", {
    value: { getUserMedia: vi.fn(async () => fakeStream()) },
    configurable: true,
  });
}

async function flush() {
  await vi.advanceTimersByTimeAsync(1);
}

beforeEach(() => {
  vi.useFakeTimers({
    toFake: [
      "setTimeout",
      "clearTimeout",
      "setInterval",
      "clearInterval",
      "Date",
      "performance",
    ],
  });
  FakeMediaRecorder.instances = [];
  vi.stubGlobal("MediaRecorder", FakeMediaRecorder);
  stubDevices();
  URL.createObjectURL = vi.fn(() => "blob:fake") as never;
  URL.revokeObjectURL = vi.fn() as never;
  recordingActions.teardown();
  recordingSession.error = null;
});

afterEach(() => {
  recordingActions.teardown();
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

describe("recordingSession 守卫", () => {
  it("非 ready 状态下 start() 不改变状态", async () => {
    expect(recordingSession.phase).toBe("idle");
    recordingActions.start();
    expect(recordingSession.phase).toBe("idle");
    expect(FakeMediaRecorder.instances).toHaveLength(0);
  });

  it("非 recording 状态下 stop() 不改变状态", async () => {
    await recordingActions.openDevice("video");
    expect(recordingSession.phase).toBe("ready");
    recordingActions.stop();
    expect(recordingSession.phase).toBe("ready");
  });

  it("openDevice 成功进入 ready，start 进入 recording 且计时推进", async () => {
    await recordingActions.openDevice("video");
    expect(recordingSession.phase).toBe("ready");

    recordingActions.start();
    expect(recordingSession.phase).toBe("recording");
    expect(FakeMediaRecorder.instances).toHaveLength(1);
    expect(
      FakeMediaRecorder.instances[0].options?.videoBitsPerSecond
    ).toBeGreaterThan(0);

    await vi.advanceTimersByTimeAsync(3000);
    expect(recordingSession.seconds).toBe(3);
  });

  it("stop 后进入 preview 并生成预览地址", async () => {
    await recordingActions.openDevice("video");
    recordingActions.start();
    await vi.advanceTimersByTimeAsync(1500);
    recordingActions.stop();
    await flush();

    expect(recordingSession.phase).toBe("preview");
    expect(recordingSession.previewUrl).toBe("blob:fake");
  });

  it("teardown 回到 idle 并清空预览", async () => {
    await recordingActions.openDevice("video");
    recordingActions.start();
    await vi.advanceTimersByTimeAsync(1000);
    recordingActions.stop();
    await flush();

    recordingActions.teardown();
    expect(recordingSession.phase).toBe("idle");
    expect(recordingSession.previewUrl).toBeNull();
    expect(recordingSession.seconds).toBe(0);
  });

  it("openDevice 期间被 teardown 后释放刚到手的设备", async () => {
    const track = { stop: vi.fn() };
    let resolveStream: (stream: unknown) => void = () => undefined;
    Object.defineProperty(navigator, "mediaDevices", {
      value: {
        getUserMedia: vi.fn(
          () => new Promise((resolve) => (resolveStream = resolve))
        ),
      },
      configurable: true,
    });

    const pending = recordingActions.openDevice("video");
    expect(recordingSession.phase).toBe("starting");
    recordingActions.teardown();
    resolveStream({ getTracks: () => [track] });
    await pending;

    expect(recordingSession.phase).toBe("idle");
    expect(track.stop).toHaveBeenCalled();
  });

  it("相机不可用时降级音频并保留提示", async () => {
    Object.defineProperty(navigator, "mediaDevices", {
      value: {
        getUserMedia: vi.fn((constraints: { video?: unknown }) =>
          constraints?.video
            ? Promise.reject(new DOMException("no camera", "NotFoundError"))
            : Promise.resolve(fakeStream())
        ),
      },
      configurable: true,
    });

    await recordingActions.openDevice("video");
    expect(recordingSession.phase).toBe("ready");
    expect(recordingSession.mode).toBe("audio");
    expect(recordingSession.error).toBe("打不开相机，已改成只录音频。");
  });

  it("preview 释放设备后 discard 会重新打开设备", async () => {
    await recordingActions.openDevice("video");
    recordingActions.start();
    await vi.advanceTimersByTimeAsync(1000);
    recordingActions.stop();
    await flush();

    recordingActions.releaseStream();
    expect(recordingSession.phase).toBe("preview");

    const getUserMedia = navigator.mediaDevices.getUserMedia as ReturnType<
      typeof vi.fn
    >;
    const callsBefore = getUserMedia.mock.calls.length;
    recordingActions.discard();
    await flush();

    expect(getUserMedia.mock.calls.length).toBe(callsBefore + 1);
    expect(recordingSession.phase).toBe("ready");
  });

  it("计时由时钟推导，不依赖 interval 触发次数", async () => {
    let tick: (() => void) | null = null;
    const setIntervalSpy = vi.spyOn(global, "setInterval").mockImplementation(((
      cb: () => void
    ) => {
      tick = cb;
      return 1;
    }) as never);

    await recordingActions.openDevice("video");
    recordingActions.start();
    // 模拟后台节流：时间过去 60s，interval 从未自动触发
    vi.advanceTimersByTime(60_000);
    expect(tick).not.toBeNull();
    (tick as unknown as () => void)();
    expect(recordingSession.seconds).toBe(60);
    setIntervalSpy.mockRestore();
  });

  it("recording 时注册 beforeunload，回到 idle 注销", async () => {
    const add = vi.spyOn(window, "addEventListener");
    const remove = vi.spyOn(window, "removeEventListener");

    await recordingActions.openDevice("video");
    recordingActions.start();
    expect(add).toHaveBeenCalledWith("beforeunload", expect.any(Function));

    recordingActions.teardown();
    expect(remove).toHaveBeenCalledWith("beforeunload", expect.any(Function));
    add.mockRestore();
    remove.mockRestore();
  });
});

describe("recordingSession 上传", () => {
  async function enterPreview() {
    await recordingActions.openDevice("video");
    recordingActions.start();
    await vi.advanceTimersByTimeAsync(1000);
    recordingActions.stop();
    await flush();
    expect(recordingSession.phase).toBe("preview");
  }

  it("上传成功回到 idle", async () => {
    await enterPreview();
    global.fetch = vi.fn(async () => ({
      ok: true,
      json: async () => ({}),
    })) as never;

    const ok = await recordingActions.upload();
    expect(ok).toBe(true);
    expect(recordingSession.phase).toBe("idle");
    expect(global.fetch).toHaveBeenCalledWith(
      "/api/practice/recordings",
      expect.objectContaining({ method: "POST" })
    );
  });

  it("上传失败回到 preview 且可重试", async () => {
    await enterPreview();
    global.fetch = vi.fn(async () => ({
      ok: false,
      json: async () => ({ error: "网络错误" }),
    })) as never;

    const ok = await recordingActions.upload();
    expect(ok).toBe(false);
    expect(recordingSession.phase).toBe("preview");
    expect(recordingSession.previewUrl).toBe("blob:fake");
    expect(recordingSession.error).toBe("网络错误");
  });
});
