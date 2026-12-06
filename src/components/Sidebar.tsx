"use client";

import { Suspense } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { UserRound, Users, Mail, KanbanSquare, Database, Sparkles, RotateCcw } from "lucide-react";
import { cn } from "@/lib/utils";
import { useApp } from "@/lib/store";
import { useHydrated } from "@/components/ui";

const NAV = [
  { href: "/onboard", label: "Background", icon: UserRound },
  { href: "/people", label: "People", icon: Users },
  { href: "/drafts", label: "Drafts", icon: Mail },
  { href: "/pipeline", label: "Pipeline", icon: KanbanSquare },
  { href: "/data", label: "Data & emails", icon: Database },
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

function SidebarView({ pathname }: { pathname: string }) {
  return (
    <>
      {/* Desktop sidebar */}
      <aside className="hidden md:flex w-60 shrink-0 flex-col border-r border-zinc-200 bg-white px-3 py-5">
        <Link href="/" className="flex items-center gap-2 px-2 pb-6">
          <span className="grid h-8 w-8 place-items-center rounded-lg bg-brand-600 text-white">
            <Sparkles className="h-4 w-4" />
          </span>
          <span className="text-lg font-semibold tracking-tight">CareerTwin</span>
        </Link>
        <nav className="flex flex-col gap-1">
          {NAV.map(({ href, label, icon: Icon }) => {
            const active = pathname === href || pathname.startsWith(href + "/");
            return (
              <Link
                key={href}
                href={href}
                className={cn(
                  "flex items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium transition-colors",
                  active ? "bg-brand-50 text-brand-700" : "text-zinc-600 hover:bg-zinc-100 hover:text-zinc-900",
                )}
              >
                <Icon className="h-4 w-4" />
                {label}
              </Link>
            );
          })}
        </nav>
        <div className="mt-auto space-y-3 px-3">
          <StartOver />
          <p className="text-xs leading-relaxed text-zinc-400">
            Test mode: emails only go to your own address. Your profile, drafts and pipeline stay in this browser.
          </p>
        </div>
      </aside>

      {/* Mobile bottom bar */}
      <nav className="md:hidden fixed inset-x-0 bottom-0 z-40 flex justify-around border-t border-zinc-200 bg-white py-2">
        {NAV.map(({ href, label, icon: Icon }) => {
          const active = pathname === href || pathname.startsWith(href + "/");
          return (
            <Link
              key={href}
              href={href}
              className={cn("flex flex-col items-center gap-0.5 text-[11px]", active ? "text-brand-600" : "text-zinc-500")}
            >
              <Icon className="h-5 w-5" />
              {label.split(" ")[0]}
            </Link>
          );
        })}
      </nav>
    </>
  );
}

/** Clears the locally stored profile, drafts and pipeline (localStorage only; nothing is stored server-side). */
function StartOver() {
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
      className="inline-flex items-center gap-1.5 text-xs font-medium text-zinc-500 hover:text-red-600"
    >
      <RotateCcw className="h-3.5 w-3.5" /> Start over
    </button>
  );
}
