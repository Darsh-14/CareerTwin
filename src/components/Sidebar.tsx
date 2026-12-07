"use client";

import { Suspense } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { UserRound, Users, Mail, KanbanSquare, Database, RotateCcw, FlaskConical } from "lucide-react";
import { cn } from "@/lib/utils";
import { useApp } from "@/lib/store";
import { useHydrated } from "@/components/ui";
import { Logo } from "@/components/Logo";

const NAV = [
  { href: "/onboard", label: "Background", short: "You", icon: UserRound },
  { href: "/people", label: "Founders", short: "Founders", icon: Users },
  { href: "/drafts", label: "Drafts", short: "Drafts", icon: Mail },
  { href: "/pipeline", label: "Pipeline", short: "Pipeline", icon: KanbanSquare },
  { href: "/data", label: "Data & emails", short: "Data", icon: Database },
];

/** Reads the current path (runtime data), so it sits inside Suspense; the static shell renders with nothing highlighted. */
export function Sidebar() {
  return (
    <Suspense fallback={<SidebarView pathname="" />}>
      <ActiveSidebar />
    </Suspense>
  );
}

function ActiveSidebar() {
  return <SidebarView pathname={usePathname()} />;
}

const isActive = (pathname: string, href: string) => pathname === href || pathname.startsWith(href + "/");

function SidebarView({ pathname }: { pathname: string }) {
  return (
    <>
      {/* Desktop sidebar */}
      <aside className="sticky top-0 hidden h-screen w-60 shrink-0 flex-col border-r border-zinc-200/80 bg-zinc-50/80 px-3 py-5 md:flex">
        <Logo className="px-2 pb-7" />
        <nav aria-label="Main" className="flex flex-col gap-0.5">
          {NAV.map(({ href, label, icon: Icon }, i) => {
            const active = isActive(pathname, href);
            return (
              <Link
                key={href}
                href={href}
                aria-current={active ? "page" : undefined}
                className={cn(
                  "group flex h-9 items-center gap-2.5 rounded-lg px-2.5 text-[13.5px] font-medium transition-colors",
                  active
                    ? "bg-white text-zinc-950 shadow-[0_1px_2px_rgb(0_0_0/0.06)] ring-1 ring-zinc-200/80"
                    : "text-zinc-600 hover:bg-zinc-200/50 hover:text-zinc-900",
                )}
              >
                <Icon className={cn("h-4 w-4", active ? "text-brand-600" : "text-zinc-500 group-hover:text-zinc-700")} />
                <span className="flex-1">{label}</span>
                {i < 4 && <span className="font-mono text-[10px] text-zinc-500" aria-hidden>{i + 1}</span>}
              </Link>
            );
          })}
        </nav>
        <div className="mt-auto space-y-3 px-1">
          <div className="rounded-lg border border-amber-200/80 bg-amber-50/70 p-3">
            <p className="flex items-center gap-1.5 text-xs font-semibold text-amber-900">
              <FlaskConical className="h-3.5 w-3.5" /> Test mode
            </p>
            <p className="mt-1 text-xs leading-relaxed text-amber-900/80">Emails only go to your own address. No founder is ever emailed.</p>
          </div>
          <p className="px-1 text-xs leading-relaxed text-zinc-500">Your profile, drafts and pipeline stay in this browser.</p>
          <StartOver />
        </div>
      </aside>

      {/* Mobile top bar */}
      <header className="sticky top-0 z-40 flex items-center justify-between border-b border-zinc-200/80 bg-white/90 px-4 py-2.5 backdrop-blur md:hidden">
        <Logo />
        <div className="flex items-center gap-3">
          <span className="rounded-full bg-amber-50 px-2 py-0.5 text-[11px] font-semibold text-amber-900 ring-1 ring-amber-200">Test mode</span>
          <StartOver compact />
        </div>
      </header>

      {/* Mobile bottom bar */}
      <nav
        aria-label="Main"
        className="fixed inset-x-0 bottom-0 z-40 flex border-t border-zinc-200 bg-white/95 px-1 pb-[max(0.25rem,env(safe-area-inset-bottom))] pt-1 backdrop-blur md:hidden"
      >
        {NAV.map(({ href, short, icon: Icon }) => {
          const active = isActive(pathname, href);
          return (
            <Link
              key={href}
              href={href}
              aria-current={active ? "page" : undefined}
              className={cn(
                "flex min-h-12 flex-1 flex-col items-center justify-center gap-0.5 rounded-lg text-[11px] font-medium",
                active ? "bg-brand-50 text-brand-700" : "text-zinc-600",
              )}
            >
              <Icon className="h-5 w-5" />
              {short}
            </Link>
          );
        })}
      </nav>
    </>
  );
}

/** Clears the locally stored profile, drafts and pipeline (localStorage only; nothing is stored server-side). */
function StartOver({ compact }: { compact?: boolean }) {
  const hydrated = useHydrated();
  const hasData = useApp((st) => st.profile !== null || Object.keys(st.outreach).length > 0);
  const reset = useApp((st) => st.reset);
  const router = useRouter();
  if (!hydrated || !hasData) return null;
  return (
    <button
      type="button"
      onClick={() => {
        if (!window.confirm("Clear your profile, drafts and pipeline from this browser?")) return;
        reset();
        router.push("/onboard");
      }}
      aria-label="Start over: clear your data from this browser"
      className="inline-flex items-center gap-1.5 rounded-md px-1 py-1 text-xs font-medium text-zinc-600 hover:text-red-600"
    >
      <RotateCcw className="h-3.5 w-3.5" /> {compact ? null : "Start over"}
    </button>
  );
}
