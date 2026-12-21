import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { message } from "antd";
import { useSnapshot } from "valtio";
import { appStore } from "@/stores/store";
import { LoginOrRegist } from "@/components/LoginOrRegist";
import {
  noteAt,
  positionsForNote,
  randomFindQuestion,
  randomPosition,
  STRING_LABELS,
} from "@/utils/fretboard";
import { PITCH_BUTTONS, pitchLabel, samePitch } from "@/utils/pitch";
import { todayShanghai } from "@/utils/practiceDate";
import { practiceGet, practicePost } from "@/utils/practiceApi";
import { apiState } from "@/services/state";

type Direction = "name" | "find";

type DirectionStats = {
  attempts: number;
  correct: number;
  accuracy: number | null;
  medianMs: number | null;
  slowest: { label: string; medianMs: number } | null;
};

type DetectData = {
  fret: {
    attempts: number;
    name: DirectionStats;
    find: DirectionStats;
  };
};

const FRETS = Array.from({ length: 13 }, (_, fret) => fret);
const MARKS = new Set([3, 5, 7, 9, 12]);

function formatDirection(label: string, stats: DirectionStats | undefined) {
  if (!stats || stats.attempts === 0) return "";
  return [
    `${label} ${stats.correct}/${stats.attempts}`,
    stats.medianMs !== null
      ? `大约 ${(stats.medianMs / 1000).toFixed(1)} 秒`
      : "",
    stats.slowest ? `慢的是 ${stats.slowest.label}` : "",
  ]
    .filter(Boolean)
    .join(" ");
}

function StringNeck({
  marks,
  onPick,
}: {
  marks: Set<number>;
  onPick?: (fret: number) => void;
}) {
  const rows = [FRETS.slice(0, 7), FRETS.slice(7)];
  return (
    <div className="space-y-1.5">
      {rows.map((row) => (
        <div
          key={row[0]}
          className="grid gap-1.5"
          style={{
            gridTemplateColumns: `repeat(${row.length}, minmax(0, 1fr))`,
          }}
        >
          {row.map((fret) => {
            const marked = marks.has(fret);
            const className = `flex h-14 flex-col items-center justify-center whitespace-nowrap rounded-xl text-sm ${
              marked
                ? "bg-[#26251e] text-[#f7f7f4]"
                : "bg-[#f2f1ed] text-[#26251e]"
            }`;
            const mark = (
              <span
                className={`mt-1 h-1.5 w-1.5 rounded-full ${
                  MARKS.has(fret) ? "bg-current opacity-70" : "opacity-0"
                }`}
              />
            );
            if (!onPick) {
              return (
                <div key={fret} className={className}>
                  {fret}
                  {mark}
                </div>
              );
            }
            return (
              <button
                key={fret}
                type="button"
                className={className}
                onPointerDown={() => onPick(fret)}
              >
                {fret}
                {mark}
              </button>
            );
          })}
        </div>
      ))}
    </div>
  );
}

export function FretboardDetect() {
  const { user } = useSnapshot(appStore);
  const loggedIn = Boolean(user?.name);
  const [ready, setReady] = useState(false);
  const [direction, setDirection] = useState<Direction>("name");
  const [position, setPosition] = useState({ string: 0, fret: 0 });
  const [target, setTarget] = useState("C");
  const [findString, setFindString] = useState(0);
  const [feedback, setFeedback] = useState<string | null>(null);
  const [answerFrets, setAnswerFrets] = useState<number[] | null>(null);
  const [stats, setStats] = useState<DetectData["fret"] | null>(null);
  const lockRef = useRef(false);
  const startedAtRef = useRef(0);
  const pausedAtRef = useRef<number | null>(null);
  const pausedMsRef = useRef(0);
  const nextTimerRef = useRef<number | null>(null);

  const reload = useCallback(async () => {
    if (!apiState.authToken) throw new Error("WAIT_AUTH");
    const data = await practiceGet<DetectData>(`detect?day=${todayShanghai()}`);
    setStats(data.fret);
  }, []);

  const armTimer = useCallback(() => {
    pausedMsRef.current = 0;
    pausedAtRef.current = document.hidden ? performance.now() : null;
    startedAtRef.current = performance.now();
  }, []);

  useEffect(() => {
    const first = randomPosition();
    const found = randomFindQuestion();
    setPosition(first);
    setTarget(found.pitch);
    setFindString(found.string);
    setReady(true);
    armTimer();
  }, [armTimer]);

  useEffect(() => {
    if (!loggedIn) return;
    let tries = 0;
    const timer = window.setInterval(() => {
      tries += 1;
      reload()
        .then(() => window.clearInterval(timer))
        .catch(() => {
          if (tries >= 8) window.clearInterval(timer);
        });
    }, 400);
    reload().catch(() => undefined);
    return () => window.clearInterval(timer);
  }, [loggedIn, reload]);

  useEffect(() => {
    const onHide = () => {
      if (document.hidden) {
        if (pausedAtRef.current === null)
          pausedAtRef.current = performance.now();
        return;
      }
      if (pausedAtRef.current !== null) {
        pausedMsRef.current += performance.now() - pausedAtRef.current;
        pausedAtRef.current = null;
      }
    };
    document.addEventListener("visibilitychange", onHide);
    return () => {
      document.removeEventListener("visibilitychange", onHide);
      if (nextTimerRef.current !== null)
        window.clearTimeout(nextTimerRef.current);
    };
  }, []);

  const nextQuestion = useCallback(
    (nextDirection: Direction) => {
      if (nextTimerRef.current !== null) {
        window.clearTimeout(nextTimerRef.current);
        nextTimerRef.current = null;
      }
      lockRef.current = false;
      setFeedback(null);
      setAnswerFrets(null);
      if (nextDirection === "name") setPosition(randomPosition());
      else {
        const found = randomFindQuestion();
        setTarget(found.pitch);
        setFindString(found.string);
      }
      armTimer();
    },
    [armTimer]
  );

  const submit = useCallback(
    async (answer: string, stringIndex: number | null, fret: number | null) => {
      if (lockRef.current || startedAtRef.current === 0) return;
      lockRef.current = true;
      const hidden =
        pausedAtRef.current === null
          ? 0
          : performance.now() - pausedAtRef.current;
      const reactionMs = Math.min(
        60000,
        Math.max(
          0,
          Math.round(
            performance.now() -
              startedAtRef.current -
              pausedMsRef.current -
              hidden
          )
        )
      );
      const prompt =
        direction === "name"
          ? `${position.string}-${position.fret}`
          : `${findString}:${target}`;
      const correct =
        direction === "name"
          ? samePitch(noteAt(position.string, position.fret), answer)
          : stringIndex === findString &&
            positionsForNote(target).some(
              (item) => item.string === stringIndex && item.fret === fret
            );
      if (!correct && direction === "find") {
        setAnswerFrets(
          positionsForNote(target)
            .filter((item) => item.string === findString)
            .map((item) => item.fret)
        );
        setFeedback(null);
      } else if (!correct) {
        setAnswerFrets(null);
        setFeedback(`是 ${pitchLabel(noteAt(position.string, position.fret))}`);
      } else {
        setAnswerFrets(null);
        setFeedback(`${(reactionMs / 1000).toFixed(1)} 秒`);
      }
      try {
        await practicePost("fret", {
          direction,
          prompt,
          answer,
          stringIndex,
          fret,
          reactionMs,
          practicedOn: todayShanghai(),
        });
        await reload();
      } catch (err) {
        message.error(err instanceof Error ? err.message : "记录失败");
      }
      if (correct) {
        nextTimerRef.current = window.setTimeout(
          () => nextQuestion(direction),
          700
        );
      }
    },
    [direction, findString, nextQuestion, position, reload, target]
  );

  if (!loggedIn) {
    return (
      <div className="mt-4 flex items-center gap-2">
        <LoginOrRegist buttonClassName="!h-11 !w-16 !px-0 text-sm" />
        <Link
          href="/regist"
          className="inline-flex h-11 w-16 items-center justify-center rounded-full border border-[#e6e5e0] bg-[#f2f1ed] text-sm text-[#26251e]"
        >
          注册
        </Link>
      </div>
    );
  }

  if (!ready) {
    return <p className="py-8 text-center text-sm text-[#8a8880]">这一题</p>;
  }

  const askedMarks =
    answerFrets === null
      ? new Set(direction === "name" ? [position.fret] : [])
      : new Set(answerFrets);

  return (
    <section>
      <div className="mb-4 flex gap-2">
        {(
          [
            ["name", "看品格说音名"],
            ["find", "看音名找位置"],
          ] as const
        ).map(([key, label]) => (
          <button
            key={key}
            type="button"
            className={`h-11 flex-1 rounded-full text-sm ${
              direction === key
                ? "bg-[#26251e] text-[#f7f7f4]"
                : "bg-[#f2f1ed] text-[#26251e]"
            }`}
            onClick={() => {
              setDirection(key);
              nextQuestion(key);
            }}
          >
            {label}
          </button>
        ))}
      </div>

      {direction === "name" ? (
        <>
          <p className="text-center font-mono text-4xl tracking-tight text-[#26251e]">
            {STRING_LABELS[position.string]}弦 {position.fret} 品
          </p>
          <p className="mt-2 mb-3 text-center text-sm text-[#8a8880]">
            先在琴上弹出，再点音名
          </p>
          <StringNeck marks={askedMarks} />
          <div className="mt-4 grid grid-cols-4 gap-2">
            {PITCH_BUTTONS.map((item) => (
              <button
                key={item.value}
                type="button"
                className="h-12 rounded-2xl bg-[#f2f1ed] text-sm text-[#26251e]"
                onPointerDown={() =>
                  submit(item.value, position.string, position.fret)
                }
              >
                {item.label}
              </button>
            ))}
          </div>
        </>
      ) : (
        <>
          <p className="text-center font-mono text-4xl tracking-tight text-[#26251e]">
            {STRING_LABELS[findString]}弦 {pitchLabel(target)}
          </p>
          <p className="mt-2 mb-3 text-center text-sm text-[#8a8880]">
            先在琴上找到，再点品位
          </p>
          <StringNeck
            marks={askedMarks}
            onPick={
              answerFrets
                ? undefined
                : (fret) => submit(`${findString}-${fret}`, findString, fret)
            }
          />
        </>
      )}

      <div className="mt-4 min-h-6 text-center text-sm text-[#6f6d66]">
        <p>{feedback ?? (answerFrets ? "这根弦上是这些品" : " ")}</p>
        {(answerFrets || (feedback && !feedback.endsWith("秒"))) && (
          <button
            type="button"
            className="mt-3 h-11 rounded-full bg-[#f2f1ed] px-5 text-sm text-[#26251e]"
            onClick={() => nextQuestion(direction)}
          >
            下一题
          </button>
        )}
      </div>
      {Boolean(feedback || answerFrets) &&
        stats &&
        (stats.name.attempts > 0 || stats.find.attempts > 0) && (
          <p className="mt-2 flex flex-wrap justify-center gap-x-2 gap-y-1 text-center text-xs text-[#8a8880]">
            {[
              formatDirection("说音名", stats.name),
              formatDirection("找位置", stats.find),
            ]
              .filter(Boolean)
              .map((item) => (
                <span key={item} className="whitespace-nowrap">
                  {item}
                </span>
              ))}
          </p>
        )}
    </section>
  );
}
