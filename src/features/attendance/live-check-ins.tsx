"use client";

import { useEffect, useState } from "react";

import { formatTime } from "@/lib/dates";

import type { LiveCheckIns as Live } from "./live";

const POLL_MS = 3000;

/**
 * Live check-in counter for the projected QR page. Polls a small JSON
 * endpoint every few seconds while the tab is visible (no websockets needed),
 * so the room sees each arrival appear. Names are shortened to first name and
 * last initial, and the organiser can hide them.
 */
export function LiveCheckIns({ workshopId, initial }: { workshopId: string; initial: Live }) {
  const [live, setLive] = useState(initial);
  const [showNames, setShowNames] = useState(true);
  const [offline, setOffline] = useState(false);

  useEffect(() => {
    let stopped = false;
    async function poll() {
      if (document.visibilityState !== "visible") return;
      try {
        const res = await fetch(`/organiser/workshops/${workshopId}/qr/live`, {
          cache: "no-store",
        });
        if (!res.ok) throw new Error(String(res.status));
        const next = (await res.json()) as Live;
        if (!stopped) {
          setLive(next);
          setOffline(false);
        }
      } catch {
        if (!stopped) setOffline(true);
      }
    }
    const timer = setInterval(poll, POLL_MS);
    document.addEventListener("visibilitychange", poll);
    return () => {
      stopped = true;
      clearInterval(timer);
      document.removeEventListener("visibilitychange", poll);
    };
  }, [workshopId]);

  return (
    <section aria-labelledby="live-heading" className="rounded-2xl border border-line bg-white p-6 shadow-sm">
      <div className="flex items-center justify-between gap-3">
        <h2 id="live-heading" className="flex items-center gap-2 text-sm font-semibold text-ink">
          <span
            className={offline ? "size-2 rounded-full bg-amber-500" : "size-2 rounded-full bg-emerald-500"}
            aria-hidden="true"
          />
          {offline ? "Reconnecting…" : "Live check-ins"}
        </h2>
        <button
          type="button"
          onClick={() => setShowNames((v) => !v)}
          className="rounded-md px-2 py-1 text-xs font-medium text-ink-muted hover:bg-slate-100 hover:text-ink"
        >
          {showNames ? "Hide names" : "Show names"}
        </button>
      </div>

      <p className="mt-4 text-center" aria-live="polite" aria-atomic="true">
        {/* re-keyed so the pop replays each time the number goes up */}
        <span key={live.count} className="inline-block animate-pop text-6xl font-semibold text-brand-700 tabular-nums">
          {live.count}
        </span>
        <span className="mt-1 block text-sm text-ink-muted">checked in</span>
      </p>

      {showNames && live.arrivals.length > 0 && (
        <ul className="mt-5 space-y-1.5" aria-label="Latest arrivals">
          {live.arrivals.map((a) => (
            <li
              key={a.id}
              className="flex animate-enter items-center justify-between rounded-lg bg-brand-50 px-3 py-2 text-sm"
            >
              <span className="font-medium text-ink">{a.name}</span>
              <span className="text-xs text-ink-muted tabular-nums">{formatTime(a.at)}</span>
            </li>
          ))}
        </ul>
      )}
      {live.count === 0 && <p className="mt-4 text-center text-sm text-ink-muted">Waiting for the first scan…</p>}
    </section>
  );
}
