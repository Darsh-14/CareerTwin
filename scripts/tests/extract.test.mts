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
