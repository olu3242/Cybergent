import type { ReactNode } from "react";
import { SampleTag } from "@/components/ui/primitives";
import { PersonaBanner } from "./sidebar";
import { screen, type ScreenKey } from "@/lib/nav";
import type { DataMode } from "@/lib/data/types";

export function PageHeader({ k, mode, title, intro, actions }: { k: ScreenKey; mode: DataMode; title?: string; intro?: string; actions?: ReactNode }) {
  const s = screen(k);
  return (
    <>
      <PersonaBanner />
      <div className="cg-page-heading flex flex-wrap items-end justify-between gap-4">
        <div>
          <div className="mb-3 flex items-center gap-3">
            <span className="eyebrow">{s.group}</span>
            {mode === "sample" && <SampleTag />}
          </div>
          <h1 className="text-3xl font-semibold md:text-4xl">{title ?? s.title}</h1>
          <p className="lead mt-2 max-w-2xl !text-base md:!text-lg">{intro ?? s.intro}</p>
        </div>
        {actions && <div className="flex flex-wrap gap-2">{actions}</div>}
      </div>
    </>
  );
}
