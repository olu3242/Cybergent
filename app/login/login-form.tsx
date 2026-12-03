"use client";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { supabaseBrowser } from "@/lib/supabase/client";

export function LoginForm({ next }: { next: string }) {
  const [state, setState] = useState<"idle" | "sent" | "error">("idle"), [msg, setMsg] = useState("");
  async function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const email = String(new FormData(e.currentTarget).get("email"));
    const db = supabaseBrowser();
    if (!db) return;
    const { error } = await db.auth.signInWithOtp({ email, options: { emailRedirectTo: `${location.origin}/auth/callback?next=${encodeURIComponent(next)}` } });
    if (error) { setState("error"); setMsg(error.message); } else { setState("sent"); setMsg("Check your inbox for the sign-in link."); }
  }
  return (
    <form onSubmit={submit} className="mt-6 space-y-4">
      <label htmlFor="email" className="block text-sm font-semibold">Work email</label>
      <input id="email" name="email" type="email" required autoComplete="email" className="min-h-11 w-full rounded-xl border border-line bg-surface px-3.5 text-ink focus:border-accent focus:outline-none" />
      <Button variant="primary" className="w-full" type="submit" disabled={state === "sent"}>Email me a sign-in link</Button>
      <p role="status" className={state === "error" ? "text-bad" : "text-ok"}>{msg}</p>
    </form>
  );
}
