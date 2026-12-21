import { createElement, useEffect, type ComponentProps } from "react";
import { hydrateRoot } from "react-dom/client";
import { AppRouterContext, type AppRouterInstance } from "next/dist/shared/lib/app-router-context.shared-runtime";
import { WorkspaceSettingsPanel } from "@/components/admin/workspace-settings";
import { SchedulerObservation } from "@/components/workspace/scheduler-observation";
import "@/app/globals.css";

// The loopback transport reloads the SQL-backed document on a Next router refresh.
const router: AppRouterInstance = {
  refresh: () => location.reload(), push: href => location.assign(href), replace: href => location.replace(href),
  back: () => history.back(), forward: () => history.forward(), prefetch: () => undefined,
};
type PanelProps = ComponentProps<typeof WorkspaceSettingsPanel> | ComponentProps<typeof SchedulerObservation>;
const props: PanelProps = JSON.parse(document.getElementById("workspace-data")!.textContent!);
function WorkspaceClient() {
  useEffect(() => { document.documentElement.dataset.hydrated = "true"; }, []);
  if ("snapshot" in props) return createElement(SchedulerObservation, props);
  return createElement(AppRouterContext.Provider, { value: router }, createElement(WorkspaceSettingsPanel, props));
}
hydrateRoot(document.getElementById("workspace-panel")!, createElement(WorkspaceClient));
