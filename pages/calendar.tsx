import Head from "next/head";
import Link from "next/link";
import { GetStaticProps } from "next";
import { serverSideTranslations } from "next-i18next/serverSideTranslations";
import { useEffect, useMemo, useState } from "react";
import { useSnapshot } from "valtio";
import { appStore } from "@/stores/store";
import { LoginOrRegist } from "@/components/LoginOrRegist";
import { RecordingPlayer } from "@/components/PracticeCheckin/RecordingPlayer";
import { localDateStr } from "@/utils/practiceDate";
import { practiceGet } from "@/utils/practiceApi";
import {
  summarizeDay,
  visibleNote,
  type DayActivity,
} from "@/utils/practiceSummary";

const WEEK = ["一", "二", "三", "四", "五", "六", "日"];

function shiftMonth(month: string, delta: number) {
  const [y, m] = month.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1 + delta, 1)).toISOString().slice(0, 7);
}

type MonthData = {
  streak: number;
  checkins: { practiced_on: string; minutes: number; note: string | null }[];
  recordings: {
    id: number;
    practiced_on: string;
    kind: string;
    title: string;
    duration_seconds: number | null;
  }[];
  activities: (DayActivity & { practiced_on: string })[];
};

export default function CalendarPage() {
  const { user } = useSnapshot(appStore);
  const today = localDateStr();
  const [month, setMonth] = useState(today.slice(0, 7));
  const [selected, setSelected] = useState(today);
  const [data, setData] = useState<MonthData | null>(null);
  const loggedIn = Boolean(user?.name);

  useEffect(() => {
    if (!loggedIn) return;
    let tries = 0;
    const load = () =>
      practiceGet<MonthData>(`calendar?month=${month}&day=${today}`)
        .then(setData)
        .catch(() => {
          tries += 1;
          if (tries < 8) window.setTimeout(load, 400);
        });
    load();
  }, [loggedIn, month, today]);

  const cells = useMemo(() => {
    const [y, m] = month.split("-").map(Number);
    const days = new Date(Date.UTC(y, m, 0)).getUTCDate();
    const first = (new Date(Date.UTC(y, m - 1, 1)).getUTCDay() + 6) % 7;
    const list: (string | null)[] = Array(first).fill(null);
    for (let d = 1; d <= days; d++)
      list.push(`${month}-${String(d).padStart(2, "0")}`);
    while (list.length % 7 !== 0) list.push(null);
    return list;
  }, [month]);

  const checkinByDate = new Map(
    (data?.checkins ?? []).map((row) => [row.practiced_on, row])
  );
  const selectedCheckin = checkinByDate.get(selected);
  const selectedRecordings = (data?.recordings ?? []).filter(
    (row) => row.practiced_on === selected
  );
  const selectedActivities = (data?.activities ?? []).filter(
    (row) => row.practiced_on === selected
  );
  const summary = summarizeDay(selectedActivities, selectedRecordings);
  const note = visibleNote(selectedCheckin?.note);

  return (
    <div className="mx-auto max-w-lg px-4 pb-6 pt-5 md:max-w-5xl md:px-6">
      <Head>
        <title>练习日历</title>
      </Head>
      {!loggedIn ? (
        <div className="mt-8 flex items-center gap-2">
          <LoginOrRegist buttonClassName="!h-8 !w-16 !px-0 text-sm" />
          <Link
            href="/regist"
            className="inline-flex h-8 w-16 items-center justify-center rounded-md border border-[#e6e5e0] bg-[#f2f1ed] text-sm text-[#26251e]"
          >
            注册
          </Link>
        </div>
      ) : (
        <div className="md:grid md:grid-cols-[minmax(0,1fr)_280px] md:items-start md:gap-8">
          <div>
            <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
              <p className="text-lg text-[#26251e]">连续 {data?.streak ?? 0}</p>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  className="h-9 rounded-md border border-[#e6e5e0] px-3 text-sm text-[#26251e]"
                  onClick={() => setMonth((value) => shiftMonth(value, -1))}
                >
                  上月
                </button>
                <span className="min-w-16 text-center text-sm text-[#8a8880]">
                  {month}
                </span>
                <button
                  type="button"
                  className="h-9 rounded-md border border-[#e6e5e0] px-3 text-sm text-[#26251e] disabled:text-[#b0aea6]"
                  disabled={month >= today.slice(0, 7)}
                  onClick={() => setMonth((value) => shiftMonth(value, 1))}
                >
                  下月
                </button>
              </div>
            </div>
            <div className="grid grid-cols-7 gap-px overflow-hidden rounded-lg border border-[#e6e5e0] bg-[#e6e5e0]">
              {WEEK.map((label) => (
                <div
                  key={label}
                  className="bg-[#f2f1ed] py-2 text-center text-xs text-[#26251e]"
                >
                  {label}
                </div>
              ))}
              {cells.map((date, index) => {
                if (!date)
                  return (
                    <div
                      key={`blank-${index}`}
                      className="aspect-square w-full bg-[#f7f7f4]"
                    />
                  );
                const practiced = checkinByDate.has(date);
                return (
                  <button
                    key={date}
                    disabled={date > today}
                    onClick={() => setSelected(date)}
                    className={`relative aspect-square w-full border-0 bg-[#f2f1ed] text-sm text-[#26251e] ${
                      date === selected
                        ? "ring-1 ring-inset ring-[#26251e]"
                        : ""
                    } ${date > today ? "text-[#c4c2ba]" : ""}`}
                  >
                    {Number(date.slice(8))}
                    {practiced && (
                      <span className="absolute bottom-1.5 left-1/2 h-1 w-1 -translate-x-1/2 rounded-full bg-[#f54e00]" />
                    )}
                  </button>
                );
              })}
            </div>
          </div>
          <div className="mt-5 space-y-3 md:mt-12">
            <h2 className="text-lg text-[#26251e]">{selected.slice(5)}</h2>
            {selectedCheckin ? (
              <div className="rounded-lg border border-[#e6e5e0] bg-[#f2f1ed] p-3">
                <p className="text-sm text-[#26251e]">
                  {summary.practiced.join(" · ") || "已练"}
                </p>
                <p className="mt-1 text-xs text-[#8a8880]">
                  {[
                    summary.exerciseCount > 0
                      ? `${summary.exerciseCount} 项练习`
                      : "",
                    summary.videoMinutes > 0
                      ? `录像 ${summary.videoMinutes} 分钟`
                      : "",
                  ]
                    .filter(Boolean)
                    .join(" · ")}
                </p>
                {note && <p className="mt-2 text-sm text-[#8a8880]">{note}</p>}
              </div>
            ) : (
              <p className="text-[#b0aea6]">—</p>
            )}
            {selectedRecordings.map((recording) => (
              <RecordingPlayer
                key={recording.id}
                id={recording.id}
                kind={recording.kind}
                title={recording.title}
                durationSeconds={recording.duration_seconds}
              />
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

export const getStaticProps: GetStaticProps = async ({ locale }) => ({
  props: {
    ...(await serverSideTranslations(locale ?? "zh", ["common", "user"])),
  },
});
