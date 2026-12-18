import { createElement, useEffect, type ComponentProps } from "react";
import { hydrateRoot } from "react-dom/client";
import { AppRouterContext, type AppRouterInstance } from "next/dist/shared/lib/app-router-context.shared-runtime";
import { WorkspaceSettingsPanel } from "@/components/admin/workspace-settings";
import "@/app/globals.css";

// The loopback transport reloads the SQL-backed document on a Next router refresh.
const router: AppRouterInstance = {
  refresh: () => location.reload(), push: href => location.assign(href), replace: href => location.replace(href),
  back: () => history.back(), forward: () => history.forward(), prefetch: () => undefined,
};
const props: ComponentProps<typeof WorkspaceSettingsPanel> = JSON.parse(document.getElementById("settings-data")!.textContent!);
function SettingsClient() {
  useEffect(() => { document.documentElement.dataset.hydrated = "true"; }, []);
  return createElement(AppRouterContext.Provider, { value: router }, createElement(WorkspaceSettingsPanel, props));
}
hydrateRoot(document.getElementById("settings-panel")!, createElement(SettingsClient));
