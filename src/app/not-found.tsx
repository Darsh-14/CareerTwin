import Link from "next/link";

export default function NotFound() {
  return (
    <div className="grid flex-1 place-items-center px-6 py-24 text-center">
      <div>
        <p className="text-sm font-semibold text-brand-600">404</p>
        <h1 className="mt-2 text-2xl font-semibold tracking-tight">That page isn&apos;t here</h1>
        <p className="mt-2 text-zinc-600">The founder or page you were looking for isn&apos;t in CareerTwin&apos;s database.</p>
        <div className="mt-6 flex justify-center gap-3">
          <Link href="/people" className="rounded-lg bg-brand-600 px-4 py-2 text-sm font-medium text-white hover:bg-brand-700">
            Browse founders
          </Link>
          <Link href="/" className="rounded-lg border border-zinc-200 px-4 py-2 text-sm font-medium text-zinc-700 hover:bg-zinc-50">
            Home
          </Link>
        </div>
      </div>
    </div>
  );
}
