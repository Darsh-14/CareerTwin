import type { ReactNode } from "react";

export function PageHeader({ title, subtitle, actions, eyebrow }: { title: string; subtitle?: string; actions?: ReactNode; eyebrow?: string }) {
  return (
    <div className="mb-6 flex flex-wrap items-end justify-between gap-4 md:mb-8">
      <div className="max-w-2xl">
        {eyebrow && <p className="mb-1.5 font-mono text-[11px] font-medium uppercase tracking-[0.12em] text-brand-600">{eyebrow}</p>}
        <h1 className="text-2xl font-semibold tracking-[-0.02em] text-zinc-950 md:text-[28px]">{title}</h1>
        {subtitle && <p className="mt-1.5 text-[14.5px] leading-relaxed text-zinc-600">{subtitle}</p>}
      </div>
      {actions && <div className="flex items-center gap-2">{actions}</div>}
    </div>
  );
}
