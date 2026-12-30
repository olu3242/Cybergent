/** A deployment lock is configuration, never caller-supplied authorization. */
export function deploymentMode(configuration: Record<string, string | undefined> = process.env) {
  const privateMode = configuration.CG_DEPLOYMENT_MODE?.trim() ?? "";
  const publicMode = configuration.NEXT_PUBLIC_CG_DEPLOYMENT_MODE?.trim() ?? "";
  const valid = (value: string) => value === "" || value === "normal" || value === "protected_preview";
  const configurationError = !valid(privateMode) || !valid(publicMode);
  const restricted = configurationError || privateMode === "protected_preview" || publicMode === "protected_preview";
  return { mode: configurationError ? "configuration_error" : restricted ? "protected_preview" : "normal", restricted } as const;
}

export const previewUnavailable = { error: "Backend operations are disabled on this protected preview", code: "PREVIEW_BACKEND_DISABLED" } as const;
