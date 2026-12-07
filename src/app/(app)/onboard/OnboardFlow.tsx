"use client";

import { useRef, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { ArrowLeft, ArrowRight, Check, CheckCircle2, FileText, GraduationCap, Briefcase, Loader2, Upload, Wrench, Heart, X } from "lucide-react";
import { Button, Card, Chip, ChipList, Field, Toggle, inputCls, useHydrated } from "@/components/ui";
import { useApp, emptyProfile } from "@/lib/store";
import { extractFacts, extractFromAnswer } from "@/lib/extract";
import { pdfErrorMessage, pdfToText } from "@/lib/pdf";
import { SAMPLE_CV } from "@/lib/sample-cv";
import { CITY_OPTIONS, DOMAIN_OPTIONS, ROLE_OPTIONS } from "@/lib/dictionaries";
import type { UserProfile } from "@/lib/types";
import { cn } from "@/lib/utils";

const STEPS = ["Your CV", "About you", "Roles", "Where & what", "Beyond work"] as const;

export function OnboardFlow() {
  const hydrated = useHydrated();
  const saved = useApp((s) => s.profile);
  const sample = useSearchParams().get("sample") === "1";
  if (!hydrated) {
    return (
      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_380px]" aria-hidden>
        <div className="h-[520px] animate-pulse rounded-xl bg-zinc-200/50" />
        <div className="h-[420px] animate-pulse rounded-xl bg-zinc-200/50" />
      </div>
    );
  }
  return <Flow initial={saved ?? emptyProfile} startWithSample={sample && !saved?.resumeText} />;
}

const SAMPLE_SOURCE = "the sample CV (Aarav, a fictional IIT Kharagpur graduate)";

/** Merge facts read from a CV into a profile. The sample CV's (fictional) email is never copied: test sends must reach a real inbox. */
function withFacts(prev: UserProfile, text: string, isSample: boolean): { profile: UserProfile; n: number } {
  const f = extractFacts(text);
  const profile: UserProfile = {
    ...prev,
    resumeText: text,
    name: prev.name || f.name || "",
    email: prev.email || (isSample ? "" : f.email || ""),
    education: f.education.length ? f.education : prev.education,
    companies: f.companies.length ? f.companies : prev.companies,
    skills: Array.from(new Set([...f.skills, ...prev.skills])),
    interests: Array.from(new Set([...f.interests, ...prev.interests])),
  };
  return { profile, n: f.education.length + f.companies.length + f.skills.length + f.interests.length };
}

function Flow({ initial, startWithSample }: { initial: UserProfile; startWithSample: boolean }) {
  const router = useRouter();
  const setProfile = useApp((s) => s.setProfile);
  const [boot] = useState(() => (startWithSample ? withFacts(initial, SAMPLE_CV, true) : null));
  const [p, setP] = useState<UserProfile>(boot?.profile ?? initial);
  const [step, setStep] = useState(0);
  const [status, setStatus] = useState<{ kind: "idle" | "reading" | "done" | "error"; msg?: string }>(
    boot
      ? { kind: "done", msg: `Loaded ${SAMPLE_SOURCE}: found ${boot.n} facts. Check them in “What CareerTwin read”.` }
      : initial.resumeText
        ? { kind: "done", msg: "Using the CV you added earlier." }
        : { kind: "idle" },
  );
  const [pasting, setPasting] = useState(false);
  const [pasted, setPasted] = useState("");
  const fileRef = useRef<HTMLInputElement>(null);
  const [drag, setDrag] = useState(false);

  const update = (patch: Partial<UserProfile>) => setP((prev) => ({ ...prev, ...patch }));
  const toggle = (key: "targetRoles" | "domains" | "cities", v: string) =>
    setP((prev) => ({ ...prev, [key]: prev[key].includes(v) ? prev[key].filter((x) => x !== v) : [...prev[key], v] }));

  function applyText(text: string, source: string, isSample = false) {
    const { n } = withFacts(p, text, isSample);
    // Merge into the latest state: a PDF read is async, and edits made meanwhile must not be lost.
    setP((prev) => withFacts(prev, text, isSample).profile);
    setStatus({ kind: "done", msg: `Read ${source}: found ${n} facts. Check them in “What CareerTwin read”.` });
  }

  async function onFile(file: File) {
    if (file.type !== "application/pdf" && !file.name.toLowerCase().endsWith(".pdf")) {
      setStatus({ kind: "error", msg: "Please upload a PDF (or paste your CV as text)." });
      return;
    }
    if (file.size > 5 * 1024 * 1024) {
      setStatus({ kind: "error", msg: "That PDF is over 5 MB." });
      return;
    }
    setStatus({ kind: "reading", msg: `Reading ${file.name}…` });
    try {
      const text = await pdfToText(file);
      if (text.replace(/\s/g, "").length < 50) {
        setStatus({ kind: "error", msg: "This PDF has almost no text (is it a scanned image?). Paste your CV as text instead." });
        return;
      }
      applyText(text, file.name);
    } catch (e) {
      console.error(e);
      setStatus({ kind: "error", msg: pdfErrorMessage(e) });
    }
  }

  function finish() {
    const fromAnswer = extractFromAnswer(p.freeText);
    const final: UserProfile = {
      ...p,
      interests: Array.from(new Set([...p.interests, ...fromAnswer.interests])),
      skills: Array.from(new Set([...p.skills, ...fromAnswer.skills])),
    };
    setProfile(final);
    router.push("/people");
  }

  const emailOk = /^\S+@\S+\.\S+$/.test(p.email.trim());
  const aboutOk = Boolean(p.name.trim()) && emailOk;
  const canNext = step !== 1 || aboutOk;
  // Steps after "About you" unlock only once it is complete; earlier steps are always reachable.
  const reachable = (i: number) => i <= 1 || aboutOk;
  const cvRead = status.kind === "done";

  return (
    <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_380px]">
      <Card className="p-0">
        {/* Stepper */}
        <div className="h-1 overflow-hidden rounded-t-xl bg-zinc-100" aria-hidden>
          <div className="h-full bg-brand-500 transition-[width] duration-500" style={{ width: `${((step + 1) / STEPS.length) * 100}%` }} />
        </div>
        <p className="sr-only" aria-live="polite">
          Step {step + 1} of {STEPS.length}: {STEPS[step]}
        </p>
        <ol className="flex gap-1 overflow-x-auto border-b border-zinc-100 px-4 py-3 sm:px-6">
          {STEPS.map((s, i) => (
            <li key={s}>
              <button
                type="button"
                onClick={() => setStep(i)}
                disabled={!reachable(i)}
                aria-current={i === step ? "step" : undefined}
                className={cn(
                  "flex items-center gap-2 whitespace-nowrap rounded-full px-3 py-1.5 text-xs font-medium transition-colors disabled:cursor-not-allowed disabled:opacity-60",
                  i === step ? "bg-brand-50 text-brand-700" : i < step ? "text-zinc-700 hover:bg-zinc-100" : "text-zinc-500 enabled:hover:bg-zinc-100",
                )}
              >
                <span
                  className={cn(
                    "grid h-5 w-5 place-items-center rounded-full text-[10px]",
                    i < step ? "bg-emerald-500 text-white" : i === step ? "bg-brand-600 text-white" : "bg-zinc-100 text-zinc-600",
                  )}
                >
                  {i < step ? <Check className="h-3 w-3" /> : i + 1}
                </span>
                {s}
              </button>
            </li>
          ))}
        </ol>

        <div key={step} className="min-h-[380px] animate-fade p-4 sm:p-6">
          {step === 0 && (
            <div className="space-y-4">
              <div>
                <h2 className="text-xl font-semibold tracking-tight">Upload your CV</h2>
                <p className="mt-1 text-sm text-zinc-600">CareerTwin pulls out your schools, companies, skills and interests. No CV handy? Use the sample one.</p>
              </div>
              {!pasting ? (
                <label
                  htmlFor="cv-file"
                  onDragOver={(e) => {
                    e.preventDefault();
                    setDrag(true);
                  }}
                  onDragLeave={() => setDrag(false)}
                  onDrop={(e) => {
                    e.preventDefault();
                    setDrag(false);
                    const f = e.dataTransfer.files[0];
                    if (f && status.kind !== "reading") onFile(f);
                  }}
                  className={cn(
                    "flex cursor-pointer flex-col items-center justify-center gap-3 rounded-2xl border-2 border-dashed px-6 py-12 text-center transition-colors focus-within:border-brand-500 focus-within:bg-brand-50/50",
                    drag ? "border-brand-500 bg-brand-50" : cvRead ? "border-emerald-300 bg-emerald-50/40" : "border-zinc-300 hover:border-brand-300 hover:bg-brand-50/30",
                    status.kind === "reading" && "cursor-wait opacity-70",
                  )}
                >
                  {status.kind === "reading" ? (
                    <Loader2 className="h-8 w-8 animate-spin text-brand-600" />
                  ) : cvRead ? (
                    <CheckCircle2 className="h-8 w-8 text-emerald-600" />
                  ) : (
                    <span className="grid h-12 w-12 place-items-center rounded-full bg-brand-50 text-brand-600">
                      <Upload className="h-5 w-5" />
                    </span>
                  )}
                  <div>
                    <p className="font-medium">{cvRead ? "CV read. Drop another to replace it" : "Drag and drop your CV, or click to choose a file"}</p>
                    <p className="mt-0.5 text-xs text-zinc-500">PDF up to 5 MB · read in your browser, never uploaded</p>
                  </div>
                  <input
                    ref={fileRef}
                    id="cv-file"
                    type="file"
                    accept="application/pdf,.pdf"
                    className="sr-only"
                    disabled={status.kind === "reading"}
                    onChange={(e) => {
                      const f = e.target.files?.[0];
                      // Clear the value so choosing the same file again (e.g. after an error) still fires onChange.
                      e.target.value = "";
                      if (f) onFile(f);
                    }}
                  />
                </label>
              ) : (
                <div className="space-y-2">
                  <textarea
                    value={pasted}
                    onChange={(e) => setPasted(e.target.value)}
                    rows={10}
                    placeholder="Paste the text of your CV here…"
                    className={inputCls + " font-mono text-xs"}
                  />
                  <Button onClick={() => applyText(pasted, "your pasted CV")} disabled={pasted.trim().length < 50}>
                    Extract facts
                  </Button>
                </div>
              )}
              {status.msg && (
                <p
                  role="status"
                  className={cn(
                    "rounded-lg px-3 py-2 text-sm",
                    status.kind === "error" ? "bg-red-50 text-red-700" : status.kind === "done" ? "bg-emerald-50 text-emerald-700" : "bg-zinc-50 text-zinc-600",
                  )}
                >
                  {status.msg}
                </p>
              )}
              <div className="flex flex-wrap gap-2 text-sm">
                <Button variant="secondary" size="sm" onClick={() => setPasting(!pasting)}>
                  <FileText className="h-4 w-4" /> {pasting ? "Upload a PDF instead" : "Paste text instead"}
                </Button>
                <Button variant="secondary" size="sm" onClick={() => applyText(SAMPLE_CV, SAMPLE_SOURCE, true)}>
                  Use the sample CV
                </Button>
              </div>
            </div>
          )}

          {step === 1 && (
            <div className="max-w-md space-y-4">
              <div>
                <h2 className="text-xl font-semibold tracking-tight">About you</h2>
                <p className="mt-1 text-sm text-zinc-600">Used to sign your emails. Test sends go to this address only.</p>
              </div>
              <Field label="Full name">
                <input className={inputCls} value={p.name} autoComplete="name" required onChange={(e) => update({ name: e.target.value })} />
              </Field>
              <Field label="Your email" hint="Use a real inbox you can check: test emails are sent here, never to founders.">
                <input
                  className={cn(inputCls, p.email && !emailOk && "border-red-300 focus:border-red-400 focus:ring-red-100")}
                  type="email"
                  autoComplete="email"
                  required
                  aria-invalid={Boolean(p.email) && !emailOk}
                  value={p.email}
                  onChange={(e) => update({ email: e.target.value })}
                  placeholder="you@gmail.com"
                />
                {p.email && !emailOk && <span className="mt-1 block text-xs text-red-600">That doesn&apos;t look like an email address yet.</span>}
              </Field>
              <Field label="Where did you grow up?" hint="Optional. A shared hometown is a strong opener.">
                <input className={inputCls} value={p.hometown ?? ""} onChange={(e) => update({ hometown: e.target.value })} placeholder="e.g. Jaipur" />
              </Field>
            </div>
          )}

          {step === 2 && (
            <div className="space-y-4">
              <div>
                <h2 className="text-xl font-semibold tracking-tight">What roles are you looking for?</h2>
                <p className="mt-1 text-sm text-zinc-600">Pick any that fit. It shapes the ask in each email.</p>
              </div>
              <div className="flex flex-wrap gap-2">
                {ROLE_OPTIONS.map((r) => (
                  <Toggle key={r} on={p.targetRoles.includes(r)} onClick={() => toggle("targetRoles", r)}>
                    {r}
                  </Toggle>
                ))}
              </div>
            </div>
          )}

          {step === 3 && (
            <div className="space-y-6">
              <div>
                <h2 className="text-xl font-semibold tracking-tight">Which spaces excite you?</h2>
                <p className="mb-4 mt-1 text-sm text-zinc-600">Startups in these domains rank higher.</p>
                <div className="flex flex-wrap gap-2">
                  {DOMAIN_OPTIONS.map((d) => (
                    <Toggle key={d} on={p.domains.includes(d)} onClick={() => toggle("domains", d)}>
                      {d}
                    </Toggle>
                  ))}
                </div>
              </div>
              <div>
                <h2 className="mb-4 text-xl font-semibold tracking-tight">Where would you like to work?</h2>
                <div className="flex flex-wrap gap-2">
                  {CITY_OPTIONS.map((c) => (
                    <Toggle key={c} on={p.cities.includes(c)} onClick={() => toggle("cities", c)}>
                      {c}
                    </Toggle>
                  ))}
                </div>
              </div>
            </div>
          )}

          {step === 4 && (
            <div className="space-y-4">
              <div>
                <h2 className="text-xl font-semibold tracking-tight">What do you spend real time on outside school or work?</h2>
                <p className="mt-1 text-sm text-zinc-600">Sports, side projects, communities, writing, anything real. This often becomes the best opener.</p>
              </div>
              <textarea
                value={p.freeText}
                onChange={(e) => update({ freeText: e.target.value })}
                rows={6}
                className={inputCls}
                placeholder="e.g. I run half marathons, play chess on weekends, and write a small newsletter about Indian fintech."
              />
              {p.freeText && <Spotted text={p.freeText} />}
            </div>
          )}
        </div>

        <div className="flex items-center justify-between gap-2 border-t border-zinc-100 px-4 py-4 sm:px-6">
          <Button variant="ghost" onClick={() => setStep((s) => Math.max(0, s - 1))} disabled={step === 0}>
            <ArrowLeft className="h-4 w-4" /> Back
          </Button>
          <div className="flex items-center gap-3">
            {step === 1 && !aboutOk && <span className="hidden text-xs text-zinc-500 sm:inline">Add your name and email to continue</span>}
            {step === 0 && !cvRead && (
              <Button variant="ghost" onClick={() => setStep(1)}>
                Skip for now
              </Button>
            )}
            {step < STEPS.length - 1 ? (
              <Button onClick={() => setStep((s) => s + 1)} disabled={!canNext || (step === 0 && !cvRead)}>
                Continue <ArrowRight className="h-4 w-4" />
              </Button>
            ) : (
              <Button onClick={finish} disabled={!aboutOk}>
                Find my founders <ArrowRight className="h-4 w-4" />
              </Button>
            )}
          </div>
        </div>
      </Card>

      <WhatWeRead p={p} setP={setP} done={cvRead} />
    </div>
  );
}

/** Live, editable panel of every fact CareerTwin will use. Nothing hidden: what you see is what matching uses. */
function WhatWeRead({ p, setP, done }: { p: UserProfile; setP: React.Dispatch<React.SetStateAction<UserProfile>>; done: boolean }) {
  const [edu, setEdu] = useState("");
  const [co, setCo] = useState("");
  const total = p.education.length + p.companies.length + p.skills.length + p.interests.length;
  return (
    <Card className={cn("h-fit space-y-5 transition-shadow duration-500 lg:sticky lg:top-8", done && total > 0 && "shadow-[0_0_0_4px_var(--color-brand-100)] ring-1 ring-brand-300")}>
      <div className="flex items-center justify-between">
        <div>
          <h2 className="font-semibold">What CareerTwin read</h2>
          <p className="text-xs text-zinc-500">Matching uses exactly these facts. Fix anything wrong.</p>
        </div>
        <span className={cn("shrink-0 whitespace-nowrap rounded-full px-2 py-0.5 text-xs font-medium tabular-nums", total ? "bg-brand-50 text-brand-700" : "bg-zinc-100 text-zinc-600")}>{total} facts</span>
      </div>
      {total === 0 && (
        <p className="rounded-lg border border-dashed border-zinc-300 px-3 py-4 text-center text-xs leading-relaxed text-zinc-500">
          Nothing yet. Upload a CV or use the sample one, and the facts appear here.
        </p>
      )}

      <Section icon={GraduationCap} title="Education">
        {p.education.map((e, i) => (
          <Row key={i} label={e.school} onRemove={() => setP((x) => ({ ...x, education: x.education.filter((_, j) => j !== i) }))}>
            <span className="font-medium">{e.school}</span>
            {(e.degree || e.year) && <span className="text-zinc-500"> · {[e.degree, e.year].filter(Boolean).join(" · ")}</span>}
          </Row>
        ))}
        <AddLine
          value={edu}
          setValue={setEdu}
          placeholder="School, degree, year"
          onAdd={(v) => {
            const [school, degree, year] = v.split(",").map((s) => s.trim());
            if (!school) return;
            setP((x) => ({ ...x, education: [...x.education, { school, degree: degree || undefined, year: Number(year) || undefined }] }));
          }}
        />
      </Section>

      <Section icon={Briefcase} title="Companies">
        {p.companies.map((c, i) => (
          <Row key={i} label={c.name} onRemove={() => setP((x) => ({ ...x, companies: x.companies.filter((_, j) => j !== i) }))}>
            <span className="font-medium">{c.name}</span>
            {c.role && <span className="text-zinc-500"> · {c.role}</span>}
          </Row>
        ))}
        <AddLine
          value={co}
          setValue={setCo}
          placeholder="Company, role"
          onAdd={(v) => {
            const [name, role] = v.split(",").map((s) => s.trim());
            if (!name) return;
            setP((x) => ({ ...x, companies: [...x.companies, { name, role: role || undefined }] }));
          }}
        />
      </Section>

      <Section icon={Wrench} title="Skills">
        <ChipList items={p.skills} onChange={(skills) => setP((x) => ({ ...x, skills }))} placeholder="Add skill" tone="brand" />
      </Section>

      <Section icon={Heart} title="Interests">
        <ChipList items={p.interests} onChange={(interests) => setP((x) => ({ ...x, interests }))} placeholder="Add interest" tone="green" />
      </Section>

      {(p.hometown || p.targetRoles.length > 0 || p.domains.length > 0 || p.cities.length > 0) && (
        <div className="space-y-1 border-t border-zinc-100 pt-4 text-xs text-zinc-500">
          {p.hometown && <p>Hometown: <span className="text-zinc-800">{p.hometown}</span></p>}
          {p.targetRoles.length > 0 && <p>Roles: <span className="text-zinc-800">{p.targetRoles.join(", ")}</span></p>}
          {p.domains.length > 0 && <p>Domains: <span className="text-zinc-800">{p.domains.join(", ")}</span></p>}
          {p.cities.length > 0 && <p>Cities: <span className="text-zinc-800">{p.cities.join(", ")}</span></p>}
        </div>
      )}
    </Card>
  );
}

function Section({ icon: Icon, title, children }: { icon: React.ComponentType<{ className?: string }>; title: string; children: React.ReactNode }) {
  return (
    <div>
      <p className="mb-2 flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wide text-zinc-500">
        <Icon className="h-3.5 w-3.5" /> {title}
      </p>
      <div className="space-y-1.5">{children}</div>
    </div>
  );
}

function Row({ children, onRemove, label }: { children: React.ReactNode; onRemove: () => void; label: string }) {
  return (
    <div className="group flex animate-fade items-start justify-between gap-2 rounded-lg bg-zinc-50 px-3 py-2 text-sm">
      <div>{children}</div>
      <button type="button" onClick={onRemove} className="rounded p-0.5 text-zinc-500 hover:bg-zinc-200 hover:text-zinc-700" aria-label={`Remove ${label}`}>
        <X className="h-3.5 w-3.5" />
      </button>
    </div>
  );
}

function AddLine({ value, setValue, placeholder, onAdd }: { value: string; setValue: (v: string) => void; placeholder: string; onAdd: (v: string) => void }) {
  return (
    <input
      value={value}
      onChange={(e) => setValue(e.target.value)}
      onKeyDown={(e) => {
        if (e.key === "Enter" && value.trim()) {
          onAdd(value.trim());
          setValue("");
        }
      }}
      placeholder={`+ ${placeholder} (Enter)`}
      aria-label={`Add ${placeholder}`}
      className="w-full rounded-lg border border-dashed border-zinc-300 px-3 py-1.5 text-xs outline-none placeholder:text-zinc-500 focus:border-brand-500 focus:ring-2 focus:ring-brand-100"
    />
  );
}

/** Live preview of what the free-text answer adds, as the same chips the facts panel uses. */
function Spotted({ text }: { text: string }) {
  const found = extractFromAnswer(text);
  const items = [...found.interests, ...found.skills];
  return (
    <div className="flex flex-wrap items-center gap-1.5 text-xs text-zinc-600" aria-live="polite">
      <span className="font-medium">Spotted:</span>
      {items.length ? items.map((i) => <Chip key={i} tone="green">{i}</Chip>) : <span>nothing yet. Name specific activities.</span>}
    </div>
  );
}
