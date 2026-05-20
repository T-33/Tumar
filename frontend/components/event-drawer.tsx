"use client";

import { useEffect } from "react";
import { EventDetail } from "./event-detail";
import type { AttackEvent } from "@/lib/types";

export function EventDrawer({ event, onClose }: { event: AttackEvent | null; onClose: () => void }) {
  useEffect(() => {
    if (!event) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [event, onClose]);

  const open = event !== null;

  return (
    <>
      <div
        onClick={onClose}
        className={`fixed inset-0 z-40 transition-opacity duration-200 ${open ? "opacity-100" : "opacity-0 pointer-events-none"}`}
        style={{ background: "rgba(0,0,0,.5)" }}
      />
      <aside
        className={`fixed top-0 right-0 z-50 h-full w-[480px] max-w-[90vw] border-l border-[var(--border)] shadow-2xl transition-transform duration-200 ${open ? "translate-x-0" : "translate-x-full"}`}
        style={{ background: "var(--background)" }}
      >
        <div className="flex items-center justify-between px-4 py-2 border-b border-[var(--border)]">
          <span className="text-[10px] uppercase tracking-wider text-[var(--text-4)]">Event detail</span>
          <button
            onClick={onClose}
            className="text-xs text-[var(--text-4)] hover:text-[var(--text-1)] transition-colors font-mono"
          >
            Esc ✕
          </button>
        </div>
        <div className="h-[calc(100%-41px)]">
          <EventDetail event={event} />
        </div>
      </aside>
    </>
  );
}
