"use client";
import { MotionConfig } from "framer-motion";
import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from "react";
import { accentVars, findPersona, PERSONA_COOKIE, PERSONAS, type ResolvedPersona } from "@/lib/personas";

// Persona changes colors and emphasis only. It never grants or removes access.
const Ctx = createContext<{ persona: ResolvedPersona | null; setPersona: (key: string | null) => void }>({ persona: null, setPersona: () => {} });
export const usePersona = () => useContext(Ctx);

function apply(p: ResolvedPersona | null) {
  const root = document.documentElement;
  Object.entries(accentVars(p)).forEach(([k, v]) => root.style.setProperty(k, v));
  if (p) root.dataset.persona = p.key; else delete root.dataset.persona;
}

export function PersonaProvider({ initial, children }: { initial: string | null; children: ReactNode }) {
  const [persona, set] = useState(() => findPersona(initial));

  const setPersona = useCallback((key: string | null) => {
    const p = findPersona(key);
    set(p);
    apply(p);
    document.cookie = p ? `${PERSONA_COOKIE}=${p.key}; path=/; max-age=31536000; samesite=lax` : `${PERSONA_COOKIE}=; path=/; max-age=0`;
  }, []);

  useEffect(() => {
    const q = new URLSearchParams(location.search).get("persona");
    if (q && findPersona(q)) setPersona(q);
  }, [setPersona]);

  return <Ctx.Provider value={{ persona, setPersona }}><MotionConfig reducedMotion="user">{children}</MotionConfig></Ctx.Provider>;
}

export function PersonaSelect({ className, id = "persona-select" }: { className?: string; id?: string }) {
  const { persona, setPersona } = usePersona();
  return (
    <label htmlFor={id} className={"flex items-center gap-2 text-sm font-medium text-ink-muted " + (className ?? "")}>
      <span className="relative flex h-2.5 w-2.5" aria-hidden="true"><span className="absolute inline-flex h-full w-full rounded-full bg-accent" /></span>
      View as
      <select id={id} value={persona?.key ?? ""} onChange={(e) => setPersona(e.target.value || null)} aria-describedby={`${id}-note`}
        className="min-h-9 rounded-lg border border-line bg-surface px-2 text-sm text-ink focus:border-accent">
        <option value="">Cybergents default</option>
        {PERSONAS.map((p) => <option key={p.key} value={p.key}>{p.label}</option>)}
      </select>
      <span id={`${id}-note`} className="sr-only">Changes colors and emphasis. Your account roles control access.</span>
    </label>
  );
}
