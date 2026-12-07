import assert from "node:assert/strict";
import { extractFacts, extractFromAnswer } from "../../src/lib/extract";
import { SAMPLE_CV } from "../../src/lib/sample-cv";
console.log(JSON.stringify(extractFacts(SAMPLE_CV), null, 1));
console.log(extractFromAnswer("I play cricket on weekends, read about climate and build side projects with LLMs"));
const alt = `PRIYA SHARMA
priya@x.com
Education
B.E. Electronics, BITS Pilani, 2019
MBA, IIM Ahmedabad 2024
Work Experience
Product Analyst @ Swiggy (2019-2022)
Associate Product Manager at CRED
Skills: SQL, Excel, Figma, product management, Tableau
Hobbies: badminton, photography, quizzing`;
console.log(JSON.stringify(extractFacts(alt), null, 1));

// ── regression checks (throw on failure) ──
const skillsOf = (cv: string) => extractFacts(cv).skills;
// No section headers at all: skills still come from the whole text.
assert.deepEqual(skillsOf("Rahul Verma\nB.Tech IIT Bombay 2020\nPython, React, Docker"), ["Python", "React", "Docker"]);
// A short "Skills: …" line is an inline header, not a bare header that swallows its content.
assert.deepEqual(skillsOf("Rahul Verma\nSkills: SQL, Excel"), ["SQL", "Excel"]);
// "Go"/"C" ending a list line (not just the whole CV).
assert.deepEqual(skillsOf("A B\nSkills\nLanguages: Python, Go, C\nFrameworks: Django"), ["Python", "C", "Go", "Django"]);
// Ordinary English words are not skills/interests.
assert.deepEqual(extractFromAnswer("I built scalable systems, reacted swiftly, expressed interest, rusty; Spring 2024 term; the fintech space; low bandwidth"), { interests: ["Fintech"], skills: [] });
// "Academic Projects" is a projects section, not education; "Experienced in …" is not a header.
assert.deepEqual(skillsOf("A B\nEducation\nIIT Delhi 2020\nAcademic Projects\nBuilt a Kafka consumer in Rust"), ["Rust", "Kafka"]);
// IIT campus names.
const schools = (cv: string) => extractFacts(cv).education.map((e) => e.school);
assert.deepEqual(schools("A B\nEducation\nIndian Institute of Technology Bhubaneswar 2022"), ["IIT Bhubaneswar"]);
assert.deepEqual(schools("A B\nEducation\nIIT Goa 2022\nIIT BHU 2020\nIIT (ISM) Dhanbad 2018"), ["IIT Goa", "IIT (BHU) Varanasi", "IIT (ISM) Dhanbad"]);
assert.equal(extractFacts("A B\nEducation\nB.E., Mechanical, NIT Trichy 2019").education[0].degree, "B.E., Mechanical");
// Email without a sentence-ending dot; "Curriculum Vitae" is not a name.
assert.equal(extractFacts("A B\nMail me at a.b@x.com.\n").email, "a.b@x.com");
assert.equal(extractFacts("Curriculum Vitae\nRahul Verma\n").name, "Rahul Verma");
// Companies: tools/clients in bullets, GSoC, schools and "internal" are not employers/roles.
const cos = (cv: string) => extractFacts(cv).companies;
assert.deepEqual(cos("A B\nExperience\nSDE Intern at Zepto\n- Deployed services on AWS Lambda; integrated Razorpay checkout\n- Google Summer of Code"), [{ name: "Zepto", role: "SDE Intern" }]);
assert.deepEqual(cos("A B\nExperience\n• Razorpay, Backend Intern 2023"), [{ name: "Razorpay", role: "Backend Intern" }]);
assert.deepEqual(cos("A B\nExperience\nResearch Intern at Microsoft Research, Bengaluru"), [{ name: "Microsoft Research", role: "Research Intern" }]);
assert.deepEqual(cos("A B\nExperience\nFlipkart, internal tools team 2022"), [{ name: "Flipkart", role: undefined }]);
assert.deepEqual(cos("Rahul Verma\nEducation\nIIT Madras\n\n  B.Tech 2020\nProjects\nBuilt a thing in Python"), []);
// A "Tech stack:" line inside a job doesn't end the experience section.
assert.deepEqual(cos("A B\nExperience\nSDE at Zepto\nTech stack: Go, Kafka\nBackend Engineer at Plivo").map((c) => c.name), ["Zepto", "Plivo"]);
// Degenerate input.
assert.deepEqual(extractFacts(""), { name: undefined, email: undefined, education: [], companies: [], skills: [], interests: [] });
console.log("extract: all assertions passed");
