import { extractFacts } from "./extract";
import { SAMPLE_CV } from "./sample-cv";
import type { UserProfile } from "./types";

/** The fictional sample user (Aarav), as onboarding would build it. Used by the landing-page demo. */
export function sampleProfile(): UserProfile {
  const f = extractFacts(SAMPLE_CV);
  return {
    name: f.name ?? "Aarav Mehta",
    email: "you@example.com",
    education: f.education,
    companies: f.companies,
    skills: f.skills,
    interests: f.interests,
    targetRoles: ["Backend Engineer", "Software Engineer"],
    domains: ["Fintech", "Dev tools", "AI"],
    cities: ["Bengaluru"],
    freeText: "",
    resumeText: SAMPLE_CV,
  };
}
