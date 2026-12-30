"use client";

import { useEffect, useState } from "react";
import { schedulerObservation } from "@/lib/data/scheduler-observation";
import type { AutomationRuntimeState } from "@/lib/data/types";

export function SchedulerObservation({ snapshot }: { snapshot: AutomationRuntimeState }) {
  const [clock, setClock] = useState<{ time: number; maximum: number }>();
  const observed = Date.parse(snapshot.observed_at);
  const deadline = observed + snapshot.scheduler.stale_after_seconds * 1000;
  const now = clock && (!Number.isFinite(clock.maximum) || clock.time < clock.maximum) ? Number.NaN : clock?.time;
  const { title, alerts, expires } = schedulerObservation(snapshot, now ?? observed);
  useEffect(() => {
    let timer: ReturnType<typeof setTimeout>;
    let maximum = Number.NEGATIVE_INFINITY;
    const update = () => {
      clearTimeout(timer);
      const time = Date.now();
      maximum = Math.max(maximum, time);
      setClock({ time, maximum });
      const next = time < observed ? observed : time < maximum ? maximum : time < expires ? expires : deadline;
      if (time < next) timer = setTimeout(update, Math.min(next - time, 2_147_483_647));
    };
    update();
    document.addEventListener("visibilitychange", update);
    return () => {
      clearTimeout(timer);
      document.removeEventListener("visibilitychange", update);
    };
  }, [observed, expires, deadline]);

  return <div role="status" className="mt-4 rounded-lg border border-line p-4 text-sm">
    <p className="font-semibold">{title}</p>
    {alerts.length > 0 && <ul className="mt-2 list-disc space-y-1 pl-5 text-ink-muted">
      {alerts.map((alert) => <li key={alert}>{alert}</li>)}
    </ul>}
  </div>;
}
