import { useCallback, useEffect, useRef, useState } from "react";
import { message } from "antd";
import {
  noteAt,
  positionsForNote,
  randomPitch,
  randomPosition,
  STRING_LABELS,
} from "@/utils/fretboard";
import { PITCH_BUTTONS, pitchLabel, samePitch } from "@/utils/pitch";
import { localDateStr } from "@/utils/practiceDate";
import { practiceGet, practicePost } from "@/utils/practiceApi";
import { apiState } from "@/services/state";

type Direction = "name" | "find";

type DirectionStats = {
  attempts: number;
  accuracy: number | null;
  medianMs: number | null;
};

type DetectData = {
  fret: {
    attempts: number;
    correct: number;
    accuracy: number | null;
    medianMs: number | null;
    slowest: { label: string; medianMs: number } | null;
    name: DirectionStats;
    find: DirectionStats;
  };
};

const FRETS = Array.from({ length: 13 }, (_, fret) => fret);

function formatDirection(label: string, stats: DirectionStats | undefined) {
  if (!stats || stats.attempts === 0) return "";
  return [
    `${label} ${stats.accuracy ?? 0}%`,
    stats.medianMs !== null ? `${(stats.medianMs / 1000).toFixed(1)} 秒` : "",
  ]
    .filter(Boolean)
    .join(" ");
}

export function FretboardDetect() {
  const [ready, setReady] = useState(false);
  const [direction, setDirection] = useState<Direction>("name");
  const [position, setPosition] = useState({ string: 0, fret: 0 });
  const [target, setTarget] = useState("C");
  const [findString, setFindString] = useState<number | null>(null);
  const [feedback, setFeedback] = useState<string | null>(null);
  const [answerSpots, setAnswerSpots] = useState<string[] | null>(null);
  const [stats, setStats] = useState<DetectData["fret"] | null>(null);
  const lockRef = useRef(false);
  const startedAtRef = useRef(0);

  const reload = useCallback(async () => {
    if (!apiState.authToken) throw new Error("WAIT_AUTH");
    const data = await practiceGet<DetectData>(`detect?day=${localDateStr()}`);
    setStats(data.fret);
  }, []);

  const armTimer = useCallback(() => {
    startedAtRef.current = 0;
    requestAnimationFrame(() => {
      requestAnimationFrame(() => {
        startedAtRef.current = performance.now();
      });
    });
  }, []);

  useEffect(() => {
    setPosition(randomPosition());
    setTarget(randomPitch());
    setReady(true);
    armTimer();
  }, [armTimer]);

  useEffect(() => {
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
  }, [reload]);

  const nextQuestion = useCallback(
    (nextDirection: Direction) => {
      lockRef.current = false;
      setFeedback(null);
      setAnswerSpots(null);
      setFindString(null);
      if (nextDirection === "name") setPosition(randomPosition());
      else setTarget(randomPitch());
      armTimer();
    },
    [armTimer]
  );

  const submit = useCallback(
    async (answer: string, stringIndex: number | null, fret: number | null) => {
      if (lockRef.current || startedAtRef.current === 0) return;
      lockRef.current = true;
      const reactionMs = Math.max(
        0,
        Math.round(performance.now() - startedAtRef.current)
      );
      const prompt =
        direction === "name" ? `${position.string}-${position.fret}` : target;
      const correct =
        direction === "name"
          ? samePitch(noteAt(position.string, position.fret), answer)
          : positionsForNote(target).some(
              (item) => item.string === stringIndex && item.fret === fret
            );
      if (!correct && direction === "find") {
        setAnswerSpots(
          positionsForNote(target).map(
            (item) => `${STRING_LABELS[item.string]}弦${item.fret}品`
          )
        );
        setFeedback(null);
      } else {
        setAnswerSpots(null);
        setFeedback(
          correct
            ? `${(reactionMs / 1000).toFixed(1)} 秒`
            : `是 ${pitchLabel(noteAt(position.string, position.fret))}`
        );
      }
      try {
        await practicePost("fret", {
          direction,
          prompt,
          answer,
          stringIndex,
          fret,
          reactionMs,
          practicedOn: localDateStr(),
        });
        await reload();
      } catch (err) {
        message.error(err instanceof Error ? err.message : "记录失败");
      }
      window.setTimeout(() => nextQuestion(direction), 700);
    },
    [direction, nextQuestion, position, reload, target]
  );

  if (!ready) {
    return <p className="py-8 text-center text-sm text-[#8a8880]">准备题目</p>;
  }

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
        <p className="mb-4 text-center text-lg text-[#26251e]">
          {STRING_LABELS[position.string]}弦 {position.fret} 品
        </p>
      ) : (
        <p className="mb-4 text-center text-lg text-[#26251e]">
          找出 {pitchLabel(target)}
          {findString !== null ? ` · ${STRING_LABELS[findString]}弦` : ""}
        </p>
      )}

      {direction === "name" ? (
        <div className="grid grid-cols-4 gap-2">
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
      ) : findString === null ? (
        <div className="grid grid-cols-3 gap-2">
          {STRING_LABELS.map((label, stringIndex) => (
            <button
              key={label}
              type="button"
              className="h-14 rounded-2xl bg-[#f2f1ed] text-base text-[#26251e]"
              onPointerDown={() => setFindString(stringIndex)}
            >
              {label}弦
            </button>
          ))}
        </div>
      ) : (
        <div>
          <div className="grid grid-cols-4 gap-2">
            {FRETS.map((fret) => (
              <button
                key={fret}
                type="button"
                className="h-12 rounded-xl bg-[#f2f1ed] text-sm text-[#26251e]"
                onPointerDown={() =>
                  submit(`${findString}-${fret}`, findString, fret)
                }
              >
                {fret}
              </button>
            ))}
          </div>
          <button
            type="button"
            className="mt-3 h-11 w-full rounded-full text-sm text-[#6f6d66]"
            onClick={() => setFindString(null)}
          >
            换弦
          </button>
        </div>
      )}

      <div className="mt-4 min-h-6 text-center text-sm text-[#6f6d66]">
        {answerSpots ? (
          <p className="flex flex-wrap justify-center gap-x-2 gap-y-1">
            {answerSpots.map((spot) => (
              <span key={spot} className="whitespace-nowrap">
                {spot}
              </span>
            ))}
          </p>
        ) : (
          <p>{feedback ?? " "}</p>
        )}
      </div>
      {stats && stats.attempts > 0 && (
        <p className="mt-2 flex flex-wrap justify-center gap-x-2 gap-y-1 text-center text-xs text-[#8a8880]">
          {[
            formatDirection("说音名", stats.name),
            formatDirection("找位置", stats.find),
            stats.slowest
              ? `最慢 ${stats.slowest.label} ${(stats.slowest.medianMs / 1000).toFixed(1)} 秒`
              : "",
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
