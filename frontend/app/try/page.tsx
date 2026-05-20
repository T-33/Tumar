"use client";

import { useEffect } from "react";
import Link from "next/link";

export default function TryRedirect() {
  useEffect(() => {
    window.location.replace("/app/playground");
  }, []);
  return (
    <div style={{ background: "var(--background)", minHeight: "100vh" }} className="flex items-center justify-center">
      <div className="card p-6 text-center">
        <p className="text-sm text-[var(--text-3)] mb-2">Перенаправление в Playground…</p>
        <Link href="/app/playground" className="text-xs text-[var(--tumar)] hover:underline">
          Если страница не открылась — нажмите сюда
        </Link>
      </div>
    </div>
  );
}
