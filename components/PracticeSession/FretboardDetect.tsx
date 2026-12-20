import { useCallback, useEffect, useMemo, useRef, useState } from "react";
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

type DetectData = {
  fret: {
    attempts: number;
    correct: number;
    accuracy: number | null;
    medianMs: number | null;
    slowest: { label: string; medianMs: number } | null;
  };
};

const FRETS = Array.from({ length: 13 }, (_, fret) => fret);

export function FretboardDetect() {
  const [ready, setReady] = useState(false);
  const [direction, setDirection] = useState<Direction>("name");
  const [position, setPosition] = useState({ string: 0, fret: 0 });
  const [target, setTarget] = useState("C");
  const [startedAt, setStartedAt] = useState(0);
  const [feedback, setFeedback] = useState<string | null>(null);
  const [stats, setStats] = useState<DetectData["fret"] | null>(null);
  const lockRef = useRef(false);

  const reload = useCallback(async () => {
    if (!apiState.authToken) throw new Error("WAIT_AUTH");
    const data = await practiceGet<DetectData>(`detect?day=${localDateStr()}`);
    setStats(data.fret);
  }, []);

  useEffect(() => {
    setPosition(randomPosition());
    setTarget(randomPitch());
    setStartedAt(performance.now());
    setReady(true);
  }, []);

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

  const nextQuestion = useCallback((nextDirection: Direction) => {
    lockRef.current = false;
    setFeedback(null);
    setStartedAt(performance.now());
    if (nextDirection === "name") setPosition(randomPosition());
    else setTarget(randomPitch());
  }, []);

  const submit = useCallback(
    async (answer: string, stringIndex: number | null, fret: number | null) => {
      if (lockRef.current) return;
      lockRef.current = true;
      const reactionMs = Math.max(0, Math.round(performance.now() - startedAt));
      const prompt =
        direction === "name" ? `${position.string}-${position.fret}` : target;
      const correct =
        direction === "name"
          ? samePitch(noteAt(position.string, position.fret), answer)
          : positionsForNote(target).some(
              (item) => item.string === stringIndex && item.fret === fret
            );
      setFeedback(
        correct
          ? `${(reactionMs / 1000).toFixed(1)} 秒`
          : direction === "name"
            ? `是 ${pitchLabel(noteAt(position.string, position.fret))}`
            : "再找一个位置"
      );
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
    [direction, nextQuestion, position, reload, startedAt, target]
  );

  const findTargets = useMemo(() => positionsForNote(target), [target]);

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
            className={`h-10 flex-1 rounded-full text-sm ${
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
        </p>
      )}

      {direction === "name" ? (
        <div className="grid grid-cols-4 gap-2">
          {PITCH_BUTTONS.map((item) => (
            <button
              key={item.value}
              type="button"
              className="h-12 rounded-2xl bg-[#f2f1ed] text-sm text-[#26251e]"
              onClick={() => submit(item.value, position.string, position.fret)}
            >
              {item.label}
            </button>
          ))}
        </div>
      ) : (
        <div className="w-full max-w-full overflow-x-auto">
          <div
            className="grid w-max min-w-full gap-1"
            style={{
              gridTemplateColumns: "28px repeat(13, minmax(36px, 1fr))",
            }}
          >
            <div />
            {FRETS.map((fret) => (
              <div
                key={`head-${fret}`}
                className="text-center text-[10px] text-[#8a8880]"
              >
                {fret}
              </div>
            ))}
            {STRING_LABELS.map((label, stringIndex) => (
              <div key={label} className="contents">
                <div className="flex items-center text-[11px] text-[#8a8880]">
                  {label}
                </div>
                {FRETS.map((fret) => {
                  const hit = findTargets.some(
                    (item) => item.string === stringIndex && item.fret === fret
                  );
                  return (
                    <button
                      key={`${stringIndex}-${fret}`}
                      type="button"
                      className={`h-11 rounded-sm text-[10px] ${
                        feedback && hit
                          ? "bg-[#26251e] text-[#f7f7f4]"
                          : "bg-[#f2f1ed] text-[#26251e]"
                      }`}
                      onClick={() =>
                        submit(`${stringIndex}-${fret}`, stringIndex, fret)
                      }
                    >
                      {feedback && hit ? pitchLabel(target) : fret}
                    </button>
                  );
                })}
              </div>
            ))}
          </div>
        </div>
      )}

      <p className="mt-4 min-h-6 text-center text-sm text-[#6f6d66]">
        {feedback ?? " "}
      </p>
      {stats && stats.attempts > 0 && (
        <p className="mt-2 text-center text-xs text-[#8a8880]">
          {[
            `${stats.correct}/${stats.attempts}`,
            stats.accuracy !== null ? `${stats.accuracy}%` : "",
            stats.medianMs !== null
              ? `中位 ${(stats.medianMs / 1000).toFixed(1)} 秒`
              : "",
            stats.slowest
              ? `最慢 ${stats.slowest.label} ${(stats.slowest.medianMs / 1000).toFixed(1)} 秒`
              : "",
          ]
            .filter(Boolean)
            .join(" · ")}
        </p>
      )}
    </section>
  );
}
