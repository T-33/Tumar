"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { Area, AreaChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import type { AttackEvent } from "@/lib/types";

const WINDOW = 60;
const CHART_HEIGHT = 84;

type Bucket = { t: number; pass: number; blocked: number; redacted: number };

function emptyBuckets(): Bucket[] {
  const now = Math.floor(Date.now() / 1000);
  return Array.from({ length: WINDOW }, (_, i) => ({
    t: now - (WINDOW - 1 - i),
    pass: 0,
    blocked: 0,
    redacted: 0,
  }));
}

export default function LiveChart({ lastEvent }: { lastEvent: AttackEvent | null }) {
  const [buckets, setBuckets] = useState<Bucket[]>(emptyBuckets);
  const seenRef = useRef<string | null>(null);

  useEffect(() => {
    const id = setInterval(() => {
      setBuckets((prev) => {
        const now = Math.floor(Date.now() / 1000);
        const next = [...prev, { t: now, pass: 0, blocked: 0, redacted: 0 }];
        return next.slice(-WINDOW);
      });
    }, 1000);
    return () => clearInterval(id);
  }, []);

  useEffect(() => {
    if (!lastEvent?.id || seenRef.current === lastEvent.id) return;
    seenRef.current = lastEvent.id;
    setBuckets((prev) => {
      if (prev.length === 0) return prev;
      const next = [...prev];
      const cur = { ...next[next.length - 1] };
      if (lastEvent.verdict === "blocked") cur.blocked += 1;
      else if (lastEvent.verdict === "redacted") cur.redacted += 1;
      else cur.pass += 1;
      next[next.length - 1] = cur;
      return next;
    });
  }, [lastEvent]);

  const data = buckets.map((b) => ({
    label: new Date(b.t * 1000).toLocaleTimeString("ru-RU", { minute: "2-digit", second: "2-digit" }),
    ...b,
  }));

  const peak = useMemo(() => {
    let m = 0;
    for (const b of buckets) m = Math.max(m, b.pass + b.blocked + b.redacted);
    return m;
  }, [buckets]);

  // Adaptive Y-axis: always show at least a value of 1 so empty traffic still has a baseline.
  const yMax = peak === 0 ? 1 : Math.max(peak, 2);

  return (
    <div className="card p-4 mb-5">
      <div className="flex items-center justify-between mb-2.5">
        <div className="flex items-center gap-2">
          <span className="text-[11px] font-semibold uppercase tracking-wider text-[var(--text-3)]">
            Requests / second
          </span>
          <span className="text-[10px] text-[var(--text-4)]">· last 60s</span>
        </div>
        <div className="flex gap-3 text-[10px] text-[var(--text-4)]">
          <span className="flex items-center gap-1.5">
            <span className="w-2 h-2 rounded-sm" style={{ background: "var(--tumar)" }} /> pass
          </span>
          <span className="flex items-center gap-1.5">
            <span className="w-2 h-2 rounded-sm" style={{ background: "var(--medium)" }} /> redacted
          </span>
          <span className="flex items-center gap-1.5">
            <span className="w-2 h-2 rounded-sm" style={{ background: "var(--critical)" }} /> blocked
          </span>
        </div>
      </div>
      <div className={peak === 0 ? "chart-grid-bg rounded-md" : ""}>
        <ResponsiveContainer width="100%" height={CHART_HEIGHT}>
          <AreaChart data={data} margin={{ top: 4, right: 4, left: -28, bottom: 0 }}>
            <CartesianGrid stroke="rgba(148,163,184,0.06)" vertical={false} />
            <XAxis dataKey="label" hide />
            <YAxis
              allowDecimals={false}
              tick={{ fontSize: 10, fill: "var(--text-4)" }}
              width={28}
              domain={[0, yMax]}
            />
            <Tooltip
              contentStyle={{
                background: "var(--card-nested)",
                border: "1px solid var(--border)",
                borderRadius: 8,
                fontSize: 11,
              }}
              labelStyle={{ color: "var(--text-3)" }}
            />
            <Area type="monotone" dataKey="pass" stackId="1" stroke="var(--tumar)" fill="var(--tumar-dim)" />
            <Area type="monotone" dataKey="redacted" stackId="1" stroke="var(--medium)" fillOpacity={0.25} fill="var(--medium)" />
            <Area type="monotone" dataKey="blocked" stackId="1" stroke="var(--critical)" fillOpacity={0.25} fill="var(--critical)" />
          </AreaChart>
        </ResponsiveContainer>
      </div>
      {peak === 0 && (
        <p className="text-[10px] text-[var(--text-4)] text-center mt-1">
          Нет трафика за последние 60 секунд
        </p>
      )}
    </div>
  );
}
