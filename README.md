# CareerTwin

Cold emails to Indian startup founders, built on what you actually share with them.

You upload your CV and answer a few questions. CareerTwin pulls out your schools, companies, skills and interests. It ranks 93 founders of 48 Indian startups by what you have in common and how well each startup fits you, and shows the reason for every rank. It then drafts a short email for each founder from those shared facts. You edit the draft and send a **test copy to yourself**. A small pipeline tracks replies and follow-ups.

- **Live demo:** https://careertwin-one.vercel.app
- **Methodology doc:** https://docs.google.com/document/d/10dL9nZ47lg2UeBR7W839R1Td-Sv2Yge2D1dYGWSlno8/edit?usp=sharing
- **Data and email method:** see `/data` in the app, which shows every check, status and cost behind the numbers below.

No API keys, no paid services, no LLM calls. Everything runs on rules and open-source libraries, mostly in your browser.

---

## Quick start

Requires Node.js 22.13 or later (pdf.js 6 needs it).

```bash
git clone https://github.com/Darsh-14/CareerTwin.git
cd CareerTwin
npm install        # also copies the pdf.js worker into public/
npm run dev        # http://localhost:3000
```

Then click **Upload your CV**, or **Try a sample profile** if you don't want to upload one. The sample is a fictional student.

Production build:

```bash
npm run build && npm start
```

### Optional: server-side test send

The default send path needs no setup. **Open in Gmail** opens a pre-filled Gmail compose window addressed to **you**, and you press Send yourself.

To try the server-side **Send test to me** button, copy `.env.example` to `.env.local` and fill it in. For Gmail, use an [App Password](https://myaccount.google.com/apppasswords).

| Variable | Purpose |
|---|---|
| `SMTP_HOST`, `SMTP_PORT` | SMTP server (default `smtp.gmail.com`, `465`) |
| `SMTP_USER`, `SMTP_PASS` | SMTP login (app password, not your real password) |
| `SELF_EMAIL` | **Every** test send goes here, whatever address the browser asks for |

`.env.local` is git-ignored. No secret is in this repo. Without these variables, the endpoint returns `501` and the UI falls back to Gmail compose.

---

## Safety: no founder is ever emailed

The brief asks that no real founder be emailed. This is enforced in three places:

1. **Server:** [src/app/api/send/route.ts](src/app/api/send/route.ts) ignores the recipient the client sends and always sends to `SELF_EMAIL`. It is rate-limited to 10 per minute. `npm test` includes a fake SMTP server test that proves this.
2. **UI:** a banner above every draft says where it goes, and the To line shows your own address. Gmail compose and follow-ups are addressed to your own email.
3. **Data:** the repo never stores a founder's full address, only the pattern (`first@`), a masked form (`v••••@sarvam.ai`) and the evidence. So the public repo is not a founder mailing list.

---

## Scripts

| Command | What it does |
|---|---|
| `npm run dev` / `build` / `start` | Next.js dev server, production build, production server |
| `npm run lint` | ESLint |
| `npm test` | Tests: CV extraction, ranking, founder descriptions, email composition and claim checks, and the self-only send lock |
| `npm run db:build` | Rebuilds `data/startups.json` and `data/founders.json` from `data/seed.ts`. Checks DNS and MX, the company site (founder names on its pages, robots.txt respected), Wikipedia (MediaWiki API, cached), careers pages and press sources. Writes `data/validation-report.json`. |
| `npm run emails:verify` | The email finder. It looks up MX records and the provider, collects addresses published on each company's own pages, infers the company's address pattern, and runs an SMTP mailbox check and catch-all test when port 25 is open. Writes `data/emails.json` and `data/email-report.json`. |

Both data scripts identify themselves as `CareerTwinBot/0.1`, obey robots.txt, run one request at a time with delays, and cache Wikipedia responses in `.cache/`. They don't touch LinkedIn, Crunchbase or any site whose terms forbid automated access.

---

## The data

**48 Indian startups and 93 founders**, chosen by hand: companies I'd want to work at, across AI, fintech, devtools, B2B SaaS, consumer, health, climate and space. Each startup has its city, sectors, stage, investors, tech stack, a one-liner, the reason it's in the database, and its sources.

How it was checked (`data/validation-report.json`):

| Check | Result |
|---|---|
| Domain resolves (DNS) | 48 / 48 |
| Domain receives mail (MX) | 47 / 48 |
| Careers page found | 37 / 48 |
| Founders confirmed by at least one source | **93 / 93** |
| … on the company's own site | 45 |
| … on Wikipedia | 39 |
| … in press, checked by hand | 31 |
| … by 2 or more sources | 22 |

The checks found real errors in the seed data, which I fixed. One was a wrong co-founder name, another a wrong IIT campus.

## Finding founder emails

The full write-up, with every founder's result, is on `/data`. In short, each address gets a status and a confidence score:

| Evidence | Status | Confidence |
|---|---|---|
| Founder's own address published by the company | verified | 95 |
| SMTP server accepts it, and the domain rejects random addresses | verified | 90 |
| Matches the company's pattern seen in 2 or more staff addresses | likely | 70 |
| … seen in 1 staff address | likely | 55 |
| Domain accepts any address (catch-all) | catch-all | 45 |
| Most common founder pattern (`first@`), unchecked | guess | 30 |
| Domain has no MX record | invalid | 0 |

**On the real sample** (316 company pages fetched in about 75 seconds):
- 107 addresses published at company domains, 47 of them belonging to individuals.
- Address patterns inferred for 7 startups.
- Mail providers: Google Workspace at 38 companies, Microsoft 365 at 7.
- Results for the 93 founders: 11 likely, 80 guesses, 2 invalid.

The SMTP check is built but was **skipped**, because this machine's internet provider blocks outbound port 25, as most home connections do. Run `npm run emails:verify` from a server with port 25 open, a VPS for about $5/month, and most guesses should resolve to verified or rejected.

**Cost per 1,000 founders:** about $5 with this pipeline on a VPS. Adding a paid checker for the addresses that stay unresolved brings it to **about $10**. For comparison, Hunter costs $10–34 and Apollo $49 or more. See `/data` for the breakdown.

---

## How it works

```
CV (PDF) ──pdf.js, in the browser──▶ text ──rule extractor──▶ facts (editable)
                                                                   │
              data/*.json (startups, founders, emails) ◀───────────┤
                                                                   ▼
                       ranking: weighted shared background + TF-IDF fit
                                                                   │
                        email composer (template, facts only) + claim checker
                                                                   │
                Open in Gmail (to you) / POST /api/send (to SELF_EMAIL only)
                                                                   │
                                   pipeline + follow-ups (localStorage)
```

- **Extraction** ([src/lib/extract.ts](src/lib/extract.ts)): finds CV sections, including inline headers like "Hobbies: …". Dictionaries cover Indian schools and IIT, NIT and IIM campuses, companies, skills and interests. Regular expressions catch roles ("SDE Intern at Razorpay"), degrees and years. Every extracted fact is shown to you and can be edited.
- **Ranking** ([src/lib/match.ts](src/lib/match.ts)): an explainable weighted score.

  | Signal | Weight |
  |---|---|
  | Same school | 28 |
  | Same company | 20 |
  | Domain fit | 20 |
  | Tech stack | 10 |
  | Text similarity (TF-IDF) | 10 |
  | Role | 5 |
  | City | 4 |
  | Shared interest | 3 |
  | Hiring | 2 |

  A weaker partial credit applies for schools in the same family, such as another IIT. Every point comes with a reason that cites your fact and the founder's.
- **Emails** ([src/lib/compose.ts](src/lib/compose.ts)): one opening line from the strongest shared fact, one line on why this startup, one line of proof from your experience, and a 15-minute ask. Drafts run about 75–105 words. A claim checker flags any school or company in your edited text that appears in neither record.
- **Pipeline** ([src/lib/store.ts](src/lib/store.ts)): Drafted → Contacted → Replied → Meeting → Closed, with follow-ups due on days 7, 14 and 21 that stop when someone replies.
- **Storage:** your profile, drafts and pipeline live only in your browser's localStorage. **Start over** in the sidebar clears them. The server keeps no user data.

### Stack

Next.js 16 (App Router, Cache Components; all 93 founder pages are prerendered), React 19, TypeScript, Tailwind CSS 4, Zustand, pdf.js, nodemailer and lucide-react. The data scripts run with `tsx` and use only Node's built-in `dns`, `net` and `fetch`.

### Project layout

```
src/app/            landing page, (app)/onboard, people, people/[id], drafts, pipeline, data; api/send
src/lib/            extract, match, compose, email patterns, store, types, dictionaries
src/components/     sidebar, UI parts, avatar, email status badge
data/seed.ts        hand-curated startups and founders (the source of truth)
data/*.json         generated database and reports
scripts/            build-db, verify-emails, tests
```

---

## Deploying to Vercel

1. Push the repo to GitHub, then **Import** it at vercel.com/new. The defaults work: framework Next.js, `npm install`, `npm run build`.
2. **Don't** add SMTP variables to a public deployment. Without them, `/api/send` stays off and visitors use Gmail compose, addressed to themselves. If you do add them, every visitor's test send goes to your `SELF_EMAIL`, limited to 10 per minute.

No other configuration is needed. The database ships as JSON in the build.

## Known limitations

- The database is small (48 startups) and curated by hand. Founder facts are as of December 2026.
- No email is SMTP-verified yet, because port 25 is blocked locally. Read the statuses as "likely" or "guess", not "verified".
- The CV extractor is rule-based. Unusual layouts, scanned PDFs and non-Indian institutions get less coverage. You can edit every field to fix misses.
- Visiting an unknown founder URL shows the 404 page but returns HTTP 200. This is how Next.js streaming with Cache Components behaves, and `dynamicParams` isn't available with that mode.
- Data lives in one browser. There are no accounts and no sync.
