import Link from "next/link";
import { cn } from "@/lib/utils";

/** CareerTwin mark: two overlapping circles (you and a founder) whose overlap is the common ground. */
export function LogoMark({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 32 32" aria-hidden className={cn("h-8 w-8", className)}>
      <rect width="32" height="32" rx="9" className="fill-zinc-950" />
      <circle cx="12.5" cy="16" r="6.5" fill="none" stroke="white" strokeWidth="2" />
      <circle cx="19.5" cy="16" r="6.5" fill="none" stroke="#8f7bff" strokeWidth="2" />
      <path d="M16 10.6a6.5 6.5 0 0 1 0 10.8a6.5 6.5 0 0 1 0-10.8z" fill="#fbbf24" />
    </svg>
  );
}

export function Logo({ href = "/", className }: { href?: string; className?: string }) {
  return (
    <Link href={href} className={cn("inline-flex items-center gap-2", className)} aria-label="CareerTwin home">
      <LogoMark />
      <span className="text-[17px] font-semibold tracking-tight text-zinc-950">CareerTwin</span>
    </Link>
  );
}
