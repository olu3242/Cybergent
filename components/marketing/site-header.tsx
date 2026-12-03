"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import { Menu, X } from "lucide-react";
import { Logo } from "@/components/logo";
import { PersonaSelect } from "@/components/persona";
import { ButtonLink } from "@/components/ui/button";
import { cn } from "@/lib/cn";

const LINKS = [["Principle", "#principle"], ["Handshake", "#handshake"], ["Evidence", "#evidence"], ["Roles", "#roles"], ["FAQ", "#faq"], ["Workspace", "/w/demo/overview"]] as const;

export function SiteHeader() {
  const [scrolled, setScrolled] = useState(false), [open, setOpen] = useState(false);
  useEffect(() => { const f = () => setScrolled(window.scrollY > 12); f(); window.addEventListener("scroll", f, { passive: true }); return () => window.removeEventListener("scroll", f); }, []);
  return (
    <header className={cn("sticky top-0 z-40 transition-all duration-300", scrolled || open ? "border-b border-line bg-void/75 backdrop-blur-xl" : "border-b border-transparent")}>
      <div className="container flex min-h-16 items-center justify-between gap-4">
        <Logo />
        <nav aria-label="Primary" className="hidden items-center gap-1 lg:flex">
          {LINKS.map(([l, h]) => <Link key={h} href={h} className="rounded-lg px-3 py-2 text-sm font-medium text-ink-muted transition hover:bg-white/5 hover:text-ink">{l}</Link>)}
        </nav>
        <div className="hidden items-center gap-3 lg:flex">
          <PersonaSelect id="persona-desktop" />
          <ButtonLink href="#early" variant="primary" size="sm">Early access</ButtonLink>
        </div>
        <button className="rounded-lg border border-line p-2 lg:hidden" aria-expanded={open} aria-controls="mobile-nav" onClick={() => setOpen(!open)}>
          {open ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}<span className="sr-only">Menu</span>
        </button>
      </div>
      {open && (
        <nav id="mobile-nav" aria-label="Primary" className="container flex flex-col gap-1 pb-5 lg:hidden">
          {LINKS.map(([l, h]) => <Link key={h} href={h} onClick={() => setOpen(false)} className="rounded-lg px-3 py-3 font-medium text-ink-muted hover:bg-white/5">{l}</Link>)}
          <PersonaSelect id="persona-mobile" className="px-3 py-2" />
          <ButtonLink href="#early" variant="primary" onClick={() => setOpen(false)}>Early access</ButtonLink>
        </nav>
      )}
    </header>
  );
}
