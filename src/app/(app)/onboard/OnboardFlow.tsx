"use client";

import { useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { ArrowLeft, ArrowRight, Check, FileText, GraduationCap, Briefcase, Loader2, Sparkles, Upload, Wrench, Heart, X } from "lucide-react";
import { Button, Card, ChipList, Field, Toggle, inputCls, useHydrated } from "@/components/ui";
import { useApp, emptyProfile } from "@/lib/store";
import { extractFacts, extractFromAnswer } from "@/lib/extract";
import { pdfToText } from "@/lib/pdf";
import { SAMPLE_CV } from "@/lib/sample-cv";
import { CITY_OPTIONS, DOMAIN_OPTIONS, ROLE_OPTIONS } from "@/lib/dictionaries";
import type { UserProfile } from "@/lib/types";
import { cn } from "@/lib/utils";

const STEPS = ["Your CV", "About you", "Roles", "Where & what", "Beyond work"] as const;

export function OnboardFlow() {
  const hydrated = useHydrated();
  const saved = useApp((s) => s.profile);
  if (!hydrated) return <div className="h-96 animate-pulse rounded-2xl bg-zinc-100" />;
  return <Flow initial={saved ?? emptyProfile} />;
}

function Flow({ initial }: { initial: UserProfile }) {
  const router = useRouter();
  const setProfile = useApp((s) => s.setProfile);
  const [p, setP] = useState<UserProfile>(initial);
  const [step, setStep] = useState(0);
  const [status, setStatus] = useState<{ kind: "idle" | "reading" | "done" | "error"; msg?: string }>(
    initial.resumeText ? { kind: "done", msg: "Using the CV you added earlier." } : { kind: "idle" },
  );
  const [pasting, setPasting] = useState(false);
  const [pasted, setPasted] = useState("");
  const fileRef = useRef<HTMLInputElement>(null);
  const [drag, setDrag] = useState(false);

  const update = (patch: Partial<UserProfile>) => setP((prev) => ({ ...prev, ...patch }));
  const toggle = (key: "targetRoles" | "domains" | "cities", v: string) =>
    setP((prev) => ({ ...prev, [key]: prev[key].includes(v) ? prev[key].filter((x) => x !== v) : [...prev[key], v] }));

  function applyText(text: string, source: string) {
    const f = extractFacts(text);
    setP((prev) => ({
      ...prev,
      resumeText: text,
      name: prev.name || f.name || "",
      email: prev.email || f.email || "",
      education: f.education.length ? f.education : prev.education,
      companies: f.companies.length ? f.companies : prev.companies,
      skills: Array.from(new Set([...f.skills, ...prev.skills])),
      interests: Array.from(new Set([...f.interests, ...prev.interests])),
    }));
    const n = f.education.length + f.companies.length + f.skills.length + f.interests.length;
    setStatus({ kind: "done", msg: `Read ${source}: found ${n} facts. Check them on the right.` });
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
      setStatus({ kind: "error", msg: "Couldn't read that PDF. Try pasting the text instead." });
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

  const canNext = step !== 1 || (p.name.trim() && /\S+@\S+\.\S+/.test(p.email));

  return (
    <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_380px]">
      <Card className="p-0">
        {/* Stepper */}
        <ol className="flex gap-1 overflow-x-auto border-b border-zinc-100 px-6 py-4">
          {STEPS.map((s, i) => (
            <li key={s}>
              <button
                onClick={() => setStep(i)}
                className={cn(
                  "flex items-center gap-2 whitespace-nowrap rounded-full px-3 py-1 text-xs font-medium",
                  i === step ? "bg-brand-50 text-brand-700" : i < step ? "text-zinc-700" : "text-zinc-400",
                )}
              >
                <span
                  className={cn(
                    "grid h-5 w-5 place-items-center rounded-full text-[10px]",
                    i < step ? "bg-emerald-500 text-white" : i === step ? "bg-brand-600 text-white" : "bg-zinc-100",
                  )}
                >
                  {i < step ? <Check className="h-3 w-3" /> : i + 1}
                </span>
                {s}
              </button>
            </li>
          ))}
        </ol>

        <div className="min-h-[380px] p-6">
          {step === 0 && (
            <div className="space-y-4">
              <div>
                <h2 className="text-lg font-semibold">Upload your CV</h2>
                <p className="text-sm text-zinc-500">PDF, under 5 MB. It is read in your browser and never uploaded anywhere.</p>
              </div>
              {!pasting ? (
                <div
                  onDragOver={(e) => {
                    e.preventDefault();
                    setDrag(true);
                  }}
                  onDragLeave={() => setDrag(false)}
                  onDrop={(e) => {
                    e.preventDefault();
                    setDrag(false);
                    const f = e.dataTransfer.files[0];
                    if (f) onFile(f);
                  }}
                  onClick={() => fileRef.current?.click()}
                  className={cn(
                    "flex cursor-pointer flex-col items-center justify-center gap-3 rounded-2xl border-2 border-dashed px-6 py-12 text-center transition-colors",
                    drag ? "border-brand-500 bg-brand-50" : "border-zinc-200 hover:border-zinc-300 hover:bg-zinc-50",
                  )}
                >
                  {status.kind === "reading" ? (
                    <Loader2 className="h-8 w-8 animate-spin text-brand-600" />
                  ) : (
                    <Upload className="h-8 w-8 text-zinc-400" />
                  )}
                  <div>
                    <p className="font-medium">Drag and drop your CV, or click to upload</p>
                    <p className="text-xs text-zinc-400">PDF only</p>
                  </div>
                  <input
                    ref={fileRef}
                    type="file"
                    accept="application/pdf,.pdf"
                    className="hidden"
                    onChange={(e) => e.target.files?.[0] && onFile(e.target.files[0])}
                  />
                </div>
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
                    <Sparkles className="h-4 w-4" /> Extract facts
                  </Button>
                </div>
              )}
              {status.msg && (
                <p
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
                <Button variant="secondary" size="sm" onClick={() => applyText(SAMPLE_CV, "the sample CV (Aarav, a fictional IIT KGP grad)")}>
                  <Sparkles className="h-4 w-4" /> Try with a sample profile
                </Button>
              </div>
            </div>
          )}

          {step === 1 && (
            <div className="max-w-md space-y-4">
              <div>
                <h2 className="text-lg font-semibold">About you</h2>
                <p className="text-sm text-zinc-500">Used to sign your emails. Test sends go to this address only.</p>
              </div>
              <Field label="Full name">
                <input className={inputCls} value={p.name} onChange={(e) => update({ name: e.target.value })} />
              </Field>
              <Field label="Your email" hint="Test emails are sent here, never to founders.">
                <input className={inputCls} type="email" value={p.email} onChange={(e) => update({ email: e.target.value })} />
              </Field>
              <Field label="Where did you grow up?" hint="Optional. A shared hometown is a strong opener.">
                <input className={inputCls} value={p.hometown ?? ""} onChange={(e) => update({ hometown: e.target.value })} placeholder="e.g. Jaipur" />
              </Field>
            </div>
          )}

          {step === 2 && (
            <div className="space-y-4">
              <div>
                <h2 className="text-lg font-semibold">What roles are you looking for?</h2>
                <p className="text-sm text-zinc-500">Pick any that fit. It shapes the ask in each email.</p>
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
                <h2 className="text-lg font-semibold">Which spaces excite you?</h2>
                <p className="mb-3 text-sm text-zinc-500">Startups in these domains rank higher.</p>
                <div className="flex flex-wrap gap-2">
                  {DOMAIN_OPTIONS.map((d) => (
                    <Toggle key={d} on={p.domains.includes(d)} onClick={() => toggle("domains", d)}>
                      {d}
                    </Toggle>
                  ))}
                </div>
              </div>
              <div>
                <h3 className="mb-3 font-semibold">Where would you like to work?</h3>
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
                <h2 className="text-lg font-semibold">What do you spend real time on outside school or work?</h2>
                <p className="text-sm text-zinc-500">Sports, side projects, communities, writing, anything real. This often becomes the best opener.</p>
              </div>
              <textarea
                value={p.freeText}
                onChange={(e) => update({ freeText: e.target.value })}
                rows={6}
                className={inputCls}
                placeholder="e.g. I run half marathons, play chess on weekends, and write a small newsletter about Indian fintech."
              />
              {p.freeText && (
                <p className="text-xs text-zinc-500">
                  Spotted:{" "}
                  {[...extractFromAnswer(p.freeText).interests, ...extractFromAnswer(p.freeText).skills].join(", ") || "nothing yet. Add specifics."}
                </p>
              )}
            </div>
          )}
        </div>

        <div className="flex items-center justify-between border-t border-zinc-100 px-6 py-4">
          <Button variant="ghost" onClick={() => setStep((s) => Math.max(0, s - 1))} disabled={step === 0}>
            <ArrowLeft className="h-4 w-4" /> Back
          </Button>
          {step < STEPS.length - 1 ? (
            <Button onClick={() => setStep((s) => s + 1)} disabled={!canNext}>
              {step === 0 && status.kind !== "done" ? "Skip, I'll fill it in" : "Continue"} <ArrowRight className="h-4 w-4" />
            </Button>
          ) : (
            <Button onClick={finish} disabled={!p.name || !p.email}>
              Find my founders <ArrowRight className="h-4 w-4" />
            </Button>
          )}
        </div>
      </Card>

      <WhatWeRead p={p} setP={setP} />
    </div>
  );
}

/** Live, editable panel of every fact CareerTwin will use. Nothing hidden: what you see is what matching uses. */
function WhatWeRead({ p, setP }: { p: UserProfile; setP: React.Dispatch<React.SetStateAction<UserProfile>> }) {
  const [edu, setEdu] = useState("");
  const [co, setCo] = useState("");
  const total = p.education.length + p.companies.length + p.skills.length + p.interests.length;
  return (
    <Card className="h-fit space-y-5 lg:sticky lg:top-8">
      <div className="flex items-center justify-between">
        <h3 className="font-semibold">What CareerTwin read</h3>
        <span className="rounded-full bg-zinc-100 px-2 py-0.5 text-xs text-zinc-500">{total} facts</span>
      </div>

      <Section icon={GraduationCap} title="Education">
        {p.education.map((e, i) => (
          <Row key={i} onRemove={() => setP((x) => ({ ...x, education: x.education.filter((_, j) => j !== i) }))}>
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
            setP((x) => ({ ...x, education: [...x.education, { school, degree: degree || undefined, year: Number(year) || undefined }] }));
          }}
        />
      </Section>

      <Section icon={Briefcase} title="Companies">
        {p.companies.map((c, i) => (
          <Row key={i} onRemove={() => setP((x) => ({ ...x, companies: x.companies.filter((_, j) => j !== i) }))}>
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
      <p className="mb-2 flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wide text-zinc-400">
        <Icon className="h-3.5 w-3.5" /> {title}
      </p>
      <div className="space-y-1.5">{children}</div>
    </div>
  );
}

function Row({ children, onRemove }: { children: React.ReactNode; onRemove: () => void }) {
  return (
    <div className="group flex items-start justify-between gap-2 rounded-lg bg-zinc-50 px-3 py-2 text-sm">
      <div>{children}</div>
      <button onClick={onRemove} className="text-zinc-300 hover:text-zinc-600" aria-label="Remove">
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
      className="w-full rounded-lg border border-dashed border-zinc-200 px-3 py-1.5 text-xs outline-none placeholder:text-zinc-400 focus:border-brand-500"
    />
  );
}
