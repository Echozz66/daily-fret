import { Button, Card } from "antd";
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
  }[];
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

  return (
    <div className="mx-auto max-w-lg px-4 pb-6 pt-5 md:max-w-5xl md:px-6">
      <Head>
        <title>练习日历</title>
      </Head>
      {!loggedIn ? (
        <Card>
          <div className="flex gap-2">
            <LoginOrRegist />
            <Link href="/regist" className="flex-1">
              <Button block>注册</Button>
            </Link>
          </div>
        </Card>
      ) : (
        <div className="md:grid md:grid-cols-[minmax(0,1fr)_280px] md:items-start md:gap-8">
          <div>
            <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
              <p className="text-xl">连续 {data?.streak ?? 0}</p>
              <div className="flex items-center gap-2">
                <Button
                  className="h-10"
                  onClick={() => setMonth((value) => shiftMonth(value, -1))}
                >
                  上月
                </Button>
                <span className="min-w-16 text-center">{month}</span>
                <Button
                  className="h-10"
                  disabled={month >= today.slice(0, 7)}
                  onClick={() => setMonth((value) => shiftMonth(value, 1))}
                >
                  下月
                </Button>
              </div>
            </div>
            <div className="grid grid-cols-7 gap-px overflow-hidden rounded-2xl border border-stone-200 bg-stone-200">
              {WEEK.map((label) => (
                <div
                  key={label}
                  className="bg-white py-2 text-center text-xs text-stone-500"
                >
                  {label}
                </div>
              ))}
              {cells.map((date, index) => {
                if (!date)
                  return (
                    <div
                      key={`blank-${index}`}
                      className="aspect-square w-full bg-white"
                    />
                  );
                const practiced = checkinByDate.has(date);
                return (
                  <button
                    key={date}
                    disabled={date > today}
                    onClick={() => setSelected(date)}
                    className={`aspect-square w-full border-0 text-sm ${practiced ? "bg-stone-900 text-white" : "bg-white"} ${
                      date === selected
                        ? "ring-2 ring-inset ring-stone-500"
                        : ""
                    } ${date > today ? "text-stone-300" : ""}`}
                  >
                    {Number(date.slice(8))}
                  </button>
                );
              })}
            </div>
          </div>
          <div className="mt-5 space-y-3 md:mt-12">
            <h2 className="text-lg">{selected.slice(5)}</h2>
            {selectedCheckin ? (
              <p className="leading-6">
                {selectedCheckin.minutes} 分钟
                {selectedCheckin.note ? ` · ${selectedCheckin.note}` : ""}
              </p>
            ) : (
              <p className="text-stone-400">—</p>
            )}
            {selectedRecordings.map((recording) => (
              <RecordingPlayer
                key={recording.id}
                id={recording.id}
                kind={recording.kind}
                title={recording.title}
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
