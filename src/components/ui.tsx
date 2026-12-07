"use client";

import { useEffect, useState, useSyncExternalStore, type ButtonHTMLAttributes, type ReactNode } from "react";
import { X, Plus, Check, CheckCircle2, AlertTriangle, XCircle } from "lucide-react";
import { cn } from "@/lib/utils";

export function Button({
  variant = "primary",
  size = "md",
  className,
  ...props
}: ButtonHTMLAttributes<HTMLButtonElement> & { variant?: "primary" | "secondary" | "ghost" | "danger"; size?: "sm" | "md" }) {
  return (
    <button
      className={cn(
        "inline-flex items-center justify-center gap-2 rounded-lg font-medium transition-[color,background-color,border-color,box-shadow,transform] duration-150 active:translate-y-px disabled:pointer-events-none disabled:opacity-50",
        size === "sm" ? "px-3 py-1.5 text-sm" : "px-4 py-2 text-sm",
        variant === "primary" && "bg-brand-600 text-white shadow-[inset_0_1px_0_rgb(255_255_255/0.15),0_1px_2px_rgb(0_0_0/0.1)] hover:bg-brand-700",
        variant === "secondary" && "border border-zinc-200 bg-white text-zinc-800 shadow-[0_1px_2px_rgb(0_0_0/0.04)] hover:border-zinc-300 hover:bg-zinc-50",
        variant === "ghost" && "text-zinc-600 hover:bg-zinc-100 hover:text-zinc-900",
        variant === "danger" && "text-red-600 hover:bg-red-50",
        className,
      )}
      {...props}
    />
  );
}

export function Card({ className, children }: { className?: string; children: ReactNode }) {
  return <div className={cn("rounded-xl border border-zinc-200/80 bg-white p-6 shadow-[0_1px_2px_rgb(0_0_0/0.04)]", className)}>{children}</div>;
}

export function Chip({ children, onRemove, tone = "zinc" }: { children: ReactNode; onRemove?: () => void; tone?: "zinc" | "brand" | "green" | "amber" }) {
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-xs font-medium",
        tone === "zinc" && "bg-zinc-100 text-zinc-700",
        tone === "brand" && "bg-brand-50 text-brand-700",
        tone === "green" && "bg-emerald-50 text-emerald-700",
        tone === "amber" && "bg-amber-50 text-amber-700",
      )}
    >
      {children}
      {onRemove && (
        <button type="button" onClick={onRemove} className="-mr-1 rounded-full p-0.5 hover:bg-black/10" aria-label={typeof children === "string" ? `Remove ${children}` : "Remove"}>
          <X className="h-3 w-3" />
        </button>
      )}
    </span>
  );
}

/** Selectable pill used for multiple-choice questions. */
export function Toggle({ on, onClick, children }: { on: boolean; onClick: () => void; children: ReactNode }) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={on}
      className={cn(
        "inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-sm transition-colors",
        on ? "border-brand-600 bg-brand-600 text-white" : "border-zinc-200 bg-white text-zinc-700 hover:border-zinc-300 hover:bg-zinc-50",
      )}
    >
      {on && <Check className="h-3.5 w-3.5" aria-hidden />}
      {children}
    </button>
  );
}

/** A list of removable chips with an inline "add" input. */
export function ChipList({
  items,
  onChange,
  placeholder = "Add…",
  tone,
}: {
  items: string[];
  onChange: (items: string[]) => void;
  placeholder?: string;
  tone?: "zinc" | "brand" | "green" | "amber";
}) {
  const [draft, setDraft] = useState("");
  const add = () => {
    const v = draft.trim();
    if (v && !items.some((i) => i.toLowerCase() === v.toLowerCase())) onChange([...items, v]);
    setDraft("");
  };
  return (
    <div className="flex flex-wrap items-center gap-1.5">
      {items.map((it) => (
        <Chip key={it} tone={tone} onRemove={() => onChange(items.filter((x) => x !== it))}>
          {it}
        </Chip>
      ))}
      <span className="inline-flex items-center rounded-full border border-dashed border-zinc-300 pl-2 pr-1 focus-within:border-brand-500 focus-within:bg-brand-50/40">
        <input
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter") {
              e.preventDefault();
              add();
            }
          }}
          placeholder={placeholder}
          aria-label={placeholder}
          className="w-24 bg-transparent py-0.5 text-xs outline-none placeholder:text-zinc-500"
        />
        <button type="button" onClick={add} className="rounded-full p-0.5 text-zinc-500 hover:text-zinc-800" aria-label={placeholder}>
          <Plus className="h-3 w-3" />
        </button>
      </span>
    </div>
  );
}

export function Field({ label, children, hint }: { label: string; children: ReactNode; hint?: string }) {
  return (
    <label className="block">
      <span className="mb-1.5 block text-sm font-medium text-zinc-700">{label}</span>
      {children}
      {hint && <span className="mt-1 block text-xs text-zinc-500">{hint}</span>}
    </label>
  );
}

export const inputCls =
  "w-full rounded-lg border border-zinc-200 bg-white px-3 py-2 text-sm outline-none transition placeholder:text-zinc-400 focus:border-brand-500 focus:ring-4 focus:ring-brand-100";

/** True after the first client render. Use it to read persisted (localStorage) state without hydration mismatches. */
const subscribeNoop = () => () => {};
export function useHydrated() {
  // Server snapshot = false, client snapshot = true: no effect or extra render needed.
  return useSyncExternalStore(subscribeNoop, () => true, () => false);
}

/** Small transient message. Announced politely to screen readers; dismisses itself after `ms`. */
export type ToastMsg = { tone: "ok" | "warn" | "err"; text: string; id: number };
export function Toast({ toast, onDone, ms = 4500 }: { toast: ToastMsg | null; onDone: () => void; ms?: number }) {
  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(onDone, ms);
    return () => clearTimeout(t);
  }, [toast, onDone, ms]);
  const Icon = toast?.tone === "ok" ? CheckCircle2 : toast?.tone === "warn" ? AlertTriangle : XCircle;
  return (
    <div role="status" aria-live="polite" className="pointer-events-none fixed inset-x-0 bottom-20 z-50 flex justify-center px-4 md:bottom-6">
      {toast && (
        <div
          key={toast.id}
          className="pointer-events-auto flex max-w-md animate-fade items-start gap-2.5 rounded-xl bg-zinc-900 px-4 py-3 text-sm text-white shadow-[0_12px_32px_-8px_rgb(0_0_0/0.35)]"
        >
          <Icon className={cn("mt-0.5 h-4 w-4 shrink-0", toast.tone === "ok" ? "text-emerald-400" : toast.tone === "warn" ? "text-amber-400" : "text-red-400")} />
          <span>{toast.text}</span>
          <button type="button" onClick={onDone} className="-mr-1 ml-1 rounded p-0.5 text-zinc-500 hover:text-white" aria-label="Dismiss">
            <X className="h-4 w-4" />
          </button>
        </div>
      )}
    </div>
  );
}

/** Uppercase section label with an icon, used across cards. */
export function Eyebrow({ children, className }: { children: ReactNode; className?: string }) {
  return <p className={cn("flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-[0.08em] text-zinc-500", className)}>{children}</p>;
}
