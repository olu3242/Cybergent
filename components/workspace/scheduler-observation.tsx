"use client";

import { useEffect, useState } from "react";
import { schedulerObservation } from "@/lib/data/scheduler-observation";
import type { AutomationRuntimeState } from "@/lib/data/types";

export function SchedulerObservation({ snapshot }: { snapshot: AutomationRuntimeState }) {
  const [now, setNow] = useState<number>();
  const observed = Date.parse(snapshot.observed_at);
  const deadline = observed + snapshot.scheduler.stale_after_seconds * 1000;
  const { title, alerts, expires } = schedulerObservation(snapshot, Math.max(now ?? observed, observed));
  useEffect(() => {
    let timer: ReturnType<typeof setTimeout>;
    const update = () => {
      clearTimeout(timer);
      const time = Date.now();
      setNow(time);
      const next = time < expires ? expires : deadline;
      if (time < next) timer = setTimeout(update, Math.min(next - time, 2_147_483_647));
    };
    update();
    document.addEventListener("visibilitychange", update);
    return () => {
      clearTimeout(timer);
      document.removeEventListener("visibilitychange", update);
    };
  }, [expires, deadline]);

  return <div role="status" className="mt-4 rounded-lg border border-line p-4 text-sm">
    <p className="font-semibold">{title}</p>
    {alerts.length > 0 && <ul className="mt-2 list-disc space-y-1 pl-5 text-ink-muted">
      {alerts.map((alert) => <li key={alert}>{alert}</li>)}
    </ul>}
  </div>;
}
