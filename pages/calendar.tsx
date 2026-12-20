import { Button, Card } from "antd";
import Head from "next/head";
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
      practiceGet<MonthData>(`calendar?month=${month}`)
        .then(setData)
        .catch(() => {
          tries += 1;
          if (tries < 8) window.setTimeout(load, 400);
        });
    load();
  }, [loggedIn, month]);

  const cells = useMemo(() => {
    const [y, m] = month.split("-").map(Number);
    const days = new Date(Date.UTC(y, m, 0)).getUTCDate();
    const first = (new Date(Date.UTC(y, m - 1, 1)).getUTCDay() + 6) % 7;
    const list: (string | null)[] = Array(first).fill(null);
    for (let d = 1; d <= days; d++)
      list.push(`${month}-${String(d).padStart(2, "0")}`);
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
    <div className="mx-auto max-w-2xl px-4 py-8">
      <Head>
        <title>练习日历</title>
      </Head>
      <h1 className="mb-2 text-3xl font-bold">日历</h1>
      {!loggedIn ? (
        <Card>
          <p className="mb-4">登录后查看练过的日子。</p>
          <LoginOrRegist />
        </Card>
      ) : (
        <>
          <div className="mb-4 flex items-end justify-between">
            <p className="text-2xl">连续 {data?.streak ?? 0} 天</p>
            <div className="flex items-center gap-2">
              <Button
                onClick={() => setMonth((value) => shiftMonth(value, -1))}
              >
                上月
              </Button>
              <span>{month}</span>
              <Button
                disabled={month >= today.slice(0, 7)}
                onClick={() => setMonth((value) => shiftMonth(value, 1))}
              >
                下月
              </Button>
            </div>
          </div>
          <div className="grid grid-cols-7 border border-stone-200">
            {WEEK.map((label) => (
              <div
                key={label}
                className="py-2 text-center text-xs text-gray-500"
              >
                {label}
              </div>
            ))}
            {cells.map((date, index) => {
              if (!date)
                return <div key={`blank-${index}`} className="aspect-square" />;
              const practiced = checkinByDate.has(date);
              return (
                <button
                  key={date}
                  disabled={date > today}
                  onClick={() => setSelected(date)}
                  className={`aspect-square text-sm ${practiced ? "bg-stone-900 text-white" : ""} ${
                    date === selected ? "ring-2 ring-inset ring-stone-500" : ""
                  }`}
                >
                  {Number(date.slice(8))}
                </button>
              );
            })}
          </div>
          <div className="mt-6 space-y-3">
            <h2>{selected}</h2>
            {selectedCheckin ? (
              <p>
                {selectedCheckin.minutes} 分钟
                {selectedCheckin.note ? ` · ${selectedCheckin.note}` : ""}
              </p>
            ) : (
              <p className="text-gray-500">这一天没打卡</p>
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
        </>
      )}
    </div>
  );
}

export const getStaticProps: GetStaticProps = async ({ locale }) => ({
  props: {
    ...(await serverSideTranslations(locale ?? "zh", ["common", "user"])),
  },
});
