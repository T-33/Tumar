"use client";

import { useEffect, useRef, useState } from "react";
import { Area, AreaChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import type { AttackEvent } from "@/lib/types";

const WINDOW = 60;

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

  // Slide the 60s window forward once per second.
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

  // Increment the current (latest) bucket when a new event arrives.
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

  return (
    <div className="card p-4 mb-6">
      <div className="flex items-center justify-between mb-3">
        <span className="text-xs font-semibold text-[var(--text-2)]">Requests / second · last 60s</span>
        <div className="flex gap-3 text-[10px] text-[var(--text-4)]">
          <span className="flex items-center gap-1">
            <span className="w-2 h-2 rounded-sm" style={{ background: "var(--tumar)" }} /> pass
          </span>
          <span className="flex items-center gap-1">
            <span className="w-2 h-2 rounded-sm" style={{ background: "var(--medium)" }} /> redacted
          </span>
          <span className="flex items-center gap-1">
            <span className="w-2 h-2 rounded-sm" style={{ background: "var(--critical)" }} /> blocked
          </span>
        </div>
      </div>
      <ResponsiveContainer width="100%" height={120}>
        <AreaChart data={data} margin={{ top: 4, right: 4, left: -28, bottom: 0 }}>
          <XAxis dataKey="label" hide />
          <YAxis allowDecimals={false} tick={{ fontSize: 10, fill: "var(--text-4)" }} width={28} />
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
          <Area type="monotone" dataKey="redacted" stackId="1" stroke="var(--medium)" fillOpacity={0.3} fill="var(--medium)" />
          <Area type="monotone" dataKey="blocked" stackId="1" stroke="var(--critical)" fillOpacity={0.3} fill="var(--critical)" />
        </AreaChart>
      </ResponsiveContainer>
    </div>
  );
}
