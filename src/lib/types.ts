// Shared domain types for CareerTwin.

export type Source = { url: string; accessedOn: string };

export type Stage = "Seed" | "Series A" | "Series B" | "Series C" | "Series D" | "Growth" | "Bootstrapped";

export interface Startup {
  id: string;
  name: string;
  website: string;
  domain: string;
  city: string;
  sectors: string[];
  stage: Stage;
  founded?: number;
  investors: string[];
  techStack: string[];
  oneLiner: string;
  whyIdWorkThere: string;
  careersUrl?: string;
  check: {
    dnsOk: boolean;
    mx: string[]; // MX hosts for the company domain (empty = domain can't receive mail)
    siteReachable: boolean;
    wikipediaUrl?: string;
    checkedOn: string;
  };
  sources: Source[];
}

export type VerificationSource = "company-site" | "wikipedia" | "press";

export type EmailStatus = "verified" | "likely" | "catch-all" | "guess" | "invalid" | "unknown";

export interface FounderEmail {
  founderId: string;
  domain: string; // mail domain used (may differ from the website domain)
  provider: string; // Google Workspace, Microsoft 365, Zoho, …
  pattern: string | null; // best pattern; the full address is rebuilt from name + pattern, never stored
  masked: string | null; // e.g. "v••••@sarvam.ai", safe to display
  status: EmailStatus;
  confidence: number; // 0-100
  smtp: "accepted" | "rejected" | "catch-all" | "not-run";
  evidence: string[];
  alternatives: string[]; // other candidate patterns, best first
  checkedOn: string;
}

export interface Founder {
  id: string;
  startupId: string;
  name: string;
  role: string;
  location: string;
  education: { school: string; degree?: string; year?: number }[];
  pastCompanies: { name: string; role?: string }[];
  highlights: string[];
  interests: string[];
  linkedinUrl?: string;
  email?: FounderEmail;
  /** Independent places the founder's name + company were confirmed. */
  verifiedBy: VerificationSource[];
  sources: Source[];
}

export interface UserProfile {
  name: string;
  email: string;
  hometown?: string;
  education: { school: string; degree?: string; year?: number }[];
  companies: { name: string; role?: string }[];
  skills: string[];
  interests: string[];
  targetRoles: string[];
  domains: string[];
  cities: string[];
  freeText: string;
  resumeText?: string;
}

export interface Draft {
  founderId: string;
  subject: string;
  body: string;
  factsUsed: string[];
  generator: "template" | "llm";
  updatedAt: string;
}

export type OutreachStage = "drafted" | "sent" | "replied" | "meeting" | "closed";

export interface Outreach {
  founderId: string;
  stage: OutreachStage;
  sentAt?: string;
  /** How the first email went out: test send via SMTP, Gmail compose, or copied by hand. */
  sentVia?: "smtp-test" | "gmail" | "copy" | "manual";
  /** Last time a test copy went to the user's own inbox. Tests never change the stage. */
  testSentAt?: string;
  followUpDue?: string;
  followUps?: number; // follow-ups sent so far (max 3: days 7, 14, 21)
  notes: { at: string; text: string }[];
}
