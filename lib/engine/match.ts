const cache = new Map<string, RegExp>();

/** Glob matcher for dotted names: "*" matches anything, "invoice.*" matches "invoice.read", "*.export" matches "invoice.export". */
export function matches(pattern: string, value: string): boolean {
  if (pattern === "*" || pattern === value) return true;
  if (!pattern.includes("*")) return false;
  let re = cache.get(pattern);
  if (!re) {
    re = new RegExp("^" + pattern.split("*").map((s) => s.replace(/[.+?^${}()|[\]\\]/g, "\\$&")).join(".*") + "$");
    cache.set(pattern, re);
  }
  return re.test(value);
}

export const anyMatch = (patterns: string[] | undefined, value: string) =>
  !patterns || patterns.length === 0 || patterns.some((p) => matches(p, value));
