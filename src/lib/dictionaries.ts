/**
 * Vocabularies for the rule-based CV extractor and for matching.
 * Deterministic, instant and free: no model call is needed to read a CV.
 */
import { founders, startups } from "./data";

/** Canonical school names → aliases (lowercase). Pattern-based IIT/NIT/IIIT/IIM handling lives in extract.ts. */
export const SCHOOL_ALIASES: Record<string, string[]> = {
  "BITS Pilani": ["bits pilani", "birla institute of technology and science", "bits goa", "bits hyderabad", "bits-pilani"],
  "IISc Bangalore": ["iisc", "indian institute of science"],
  "Delhi Technological University": ["delhi technological university", "dtu", "delhi college of engineering"],
  "NSIT Delhi": ["nsit", "netaji subhas institute of technology", "netaji subhas university of technology", "nsut"],
  "University of Delhi": ["university of delhi", "delhi university"],
  "Jadavpur University": ["jadavpur university"],
  "Anna University": ["anna university"],
  "VIT Vellore": ["vellore institute of technology", "vit vellore", "vit university"],
  "Manipal Institute of Technology": ["manipal institute of technology", "manipal university", "manipal academy"],
  "SRM Institute of Science and Technology": ["srm institute", "srm university"],
  "PES University": ["pes university", "pes institute of technology", "pesit"],
  "RV College of Engineering": ["rv college of engineering", "rvce"],
  "College of Engineering Pune": ["college of engineering pune", "coep"],
  "Thapar Institute": ["thapar institute", "thapar university"],
  "IIIT Delhi": ["iiit delhi", "iiit-delhi", "indraprastha institute of information technology"],
  "IIIT Hyderabad": ["iiit hyderabad", "iiit-hyderabad", "iiit-h", "international institute of information technology, hyderabad"],
  "IIIT Bangalore": ["iiit bangalore", "iiit-b", "iiitb"],
  "ISB Hyderabad": ["indian school of business", "isb hyderabad"],
  "XLRI": ["xlri"],
  "AIIMS Delhi": ["aiims"],
  "Ashoka University": ["ashoka university"],
  "St. Stephen's College": ["st. stephen's college", "st stephens college"],
  "Shri Ram College of Commerce": ["shri ram college of commerce", "srcc"],
  "Wilson College, Mumbai": ["wilson college"],
  "Stanford University": ["stanford university"],
  "Stanford Graduate School of Business": ["stanford graduate school of business", "stanford gsb"],
  "Carnegie Mellon University": ["carnegie mellon", "cmu"],
  "ETH Zurich": ["eth zurich", "eth zürich"],
  "Nanyang Technological University": ["nanyang technological university", "ntu singapore"],
  "National University of Singapore": ["national university of singapore", "nus"],
  "MIT": ["massachusetts institute of technology"],
  "Harvard University": ["harvard"],
  "UC Berkeley": ["uc berkeley", "university of california, berkeley"],
  "Georgia Tech": ["georgia institute of technology", "georgia tech"],
};

export const IIT_CAMPUSES = [
  "Bombay", "Delhi", "Madras", "Kanpur", "Kharagpur", "Roorkee", "Guwahati", "Hyderabad", "BHU", "Varanasi",
  "Indore", "Gandhinagar", "Ropar", "Patna", "Bhubaneswar", "Mandi", "Jodhpur", "Dhanbad", "ISM", "Tirupati",
  "Palakkad", "Goa", "Jammu", "Dharwad", "Bhilai",
];
export const IIT_SHORT: Record<string, string> = {
  iitb: "Bombay", iitd: "Delhi", iitm: "Madras", iitk: "Kanpur", iitkgp: "Kharagpur", iitr: "Roorkee", iitg: "Guwahati", iith: "Hyderabad",
};

/** Well-known employers. Founder-DB companies and our startups are merged in below. */
const BASE_COMPANIES = [
  "Google", "Microsoft", "Amazon", "AWS", "Meta", "Facebook", "Apple", "Netflix", "Adobe", "Salesforce", "Oracle", "IBM",
  "Intel", "Nvidia", "Qualcomm", "Samsung", "Cisco", "VMware", "Atlassian", "Uber", "LinkedIn", "Twitter", "Walmart",
  "Goldman Sachs", "J.P. Morgan", "JPMorgan", "Morgan Stanley", "American Express", "Deutsche Bank", "Barclays", "Citi",
  "Flipkart", "Myntra", "Swiggy", "Zomato", "Paytm", "PhonePe", "Ola", "Meesho", "Nykaa", "Dunzo", "Groww", "Freshworks",
  "Zoho", "InMobi", "Infosys", "TCS", "Tata Consultancy Services", "Wipro", "HCL", "Tech Mahindra", "Accenture", "Deloitte",
  "McKinsey", "BCG", "Bain", "EY", "KPMG", "PwC", "Schlumberger", "Texas Instruments", "Directi", "Housing.com", "Hike",
  "Grofers", "Blinkit", "ISRO", "DRDO", "Microsoft Research", "Google DeepMind", "OpenAI", "Anthropic", "Rubrik", "Nutanix",
  "Sprinklr", "MakeMyTrip", "Cognizant", "Capgemini", "Mu Sigma", "Fractal Analytics", "Tower Research", "Optiver",
  "Jane Street", "D. E. Shaw", "Sequoia", "Peak XV Partners", "Accel", "Lightspeed", "Futures First", "Cube26",
];

export const COMPANIES: string[] = Array.from(
  new Set([
    ...BASE_COMPANIES,
    ...startups.map((s) => s.name),
    ...founders.flatMap((f) => f.pastCompanies.map((c) => c.name)),
  ]),
).filter((c) => c.length > 2);

/** Skills: canonical → regex source (word-boundary safe for tricky tokens). */
export const SKILLS: Record<string, string> = {
  Python: "python", Java: "java(?!script)", JavaScript: "javascript|\\bjs\\b", TypeScript: "typescript|\\bts\\b",
  "C++": "c\\+\\+|cpp", C: "\\bc\\b(?![+#])(?=\\s*(?:,|/|\\)|$|programming))", "C#": "c#", Go: "golang|\\bgo\\b(?=\\s*(?:lang|,|\\)|/|$))", Rust: "\\brust\\b",
  Kotlin: "kotlin", Swift: "\\bswift(?:ui)?\\b", Ruby: "ruby", PHP: "\\bphp\\b", Scala: "\\bscala\\b", Haskell: "haskell", Elixir: "elixir",
  SQL: "\\bsql\\b", R: "\\br programming|rstudio|tidyverse", Dart: "\\bdart\\b", Solidity: "solidity",
  React: "react(?:\\.?js)?\\b(?!\\s*native)", "React Native": "react native", "Next.js": "next\\.?js", "Node.js": "node\\.?js",
  Express: "express(?:\\.?js)?\\b", Django: "django", Flask: "flask", FastAPI: "fastapi",
  Spring: "spring\\s*boot|\\bspring\\b(?!\\s*(?:'?\\d|semester|term|break|intern))",
  "Vue.js": "vue(?:\\.js)?", Angular: "angular", Svelte: "svelte", Flutter: "flutter", "Tailwind CSS": "tailwind",
  GraphQL: "graphql", "REST APIs": "rest(?:ful)?\\s*apis?", gRPC: "grpc", HTML: "\\bhtml5?\\b", CSS: "\\bcss3?\\b",
  PostgreSQL: "postgres(?:ql)?", MySQL: "mysql", MongoDB: "mongo(?:db)?", Redis: "redis", Kafka: "kafka",
  Elasticsearch: "elasticsearch", DynamoDB: "dynamodb", Firebase: "firebase", Supabase: "supabase",
  AWS: "\\baws\\b|amazon web services", GCP: "\\bgcp\\b|google cloud", Azure: "azure", Docker: "docker",
  Kubernetes: "kubernetes|\\bk8s\\b", Terraform: "terraform", Linux: "linux", Git: "\\bgit\\b", "CI/CD": "ci\\s*/\\s*cd",
  "Machine Learning": "machine learning|\\bml\\b", "Deep Learning": "deep learning", NLP: "\\bnlp\\b|natural language processing",
  "Computer Vision": "computer vision|\\bopencv\\b", LLMs: "\\bllms?\\b|large language models?", "Generative AI": "generative ai|gen\\s?ai",
  RAG: "\\brag\\b|retrieval[- ]augmented", PyTorch: "pytorch", TensorFlow: "tensorflow", "scikit-learn": "scikit|sklearn",
  Pandas: "pandas", NumPy: "numpy", LangChain: "langchain", "Hugging Face": "hugging\\s?face", "Data Analysis": "data analy(?:sis|tics)",
  Tableau: "tableau", "Power BI": "power\\s?bi", Excel: "\\bexcel\\b", Spark: "\\bspark\\b|pyspark", Airflow: "airflow",
  "System Design": "system design", "Distributed Systems": "distributed systems", Microservices: "microservices",
  "Data Structures & Algorithms": "data structures|algorithms|\\bdsa\\b", Blockchain: "blockchain|web3",
  Figma: "figma", "Product Management": "product management|product manager", "UI/UX": "ui\\s*/\\s*ux|user experience|ux design",
  "Growth Marketing": "growth marketing|performance marketing", SEO: "\\bseo\\b", Embedded: "embedded systems?",
  Robotics: "robotics", ROS: "\\bros\\b", MATLAB: "matlab", Android: "android", iOS: "\\bios\\b",
};

/** Interests/activities: canonical → regex source. */
export const INTERESTS: Record<string, string> = {
  Cricket: "cricket", Football: "football|soccer", Basketball: "basketball", Badminton: "badminton", Tennis: "tennis",
  "Table Tennis": "table tennis", Chess: "chess", Running: "running|marathon|half[- ]marathon", Cycling: "cycling",
  Trekking: "trek(?:king)?|hiking|mountaineering", Swimming: "swimming", Fitness: "fitness|\\bgym\\b|weightlifting|calisthenics",
  Yoga: "yoga", Music: "\\bmusic\\b|singing|\\bbands?\\b", Guitar: "guitar", Photography: "photography", Reading: "reading|books",
  Writing: "writing|blog(?:ging)?|newsletter", Quizzing: "quiz(?:zing)?", Debating: "debat(?:e|ing)|\\bmun\\b|model united nations",
  "Open source": "open[- ]source|\\bgsoc\\b|google summer of code", Hackathons: "hackathons?", "Competitive programming": "competitive programming|codeforces|codechef|icpc",
  Startups: "startups?|entrepreneurship|e-cell", Investing: "investing|stock market|personal finance", Gaming: "gaming|esports",
  Travel: "travel(?:ling|ing)?", Cooking: "cooking|baking", Design: "\\bdesign\\b|sketching|drawing|painting",
  Volunteering: "volunteer(?:ing)?|\\bnss\\b|\\bngo\\b|teaching kids", Teaching: "teaching|tutoring|mentoring",
  Astronomy: "astronomy|astrophysics|space\\s+(?:tech|exploration|science)", "Formula 1": "formula 1|\\bf1\\b", Dance: "\\bdance|dancing", Theatre: "theatre|theater|drama",
  Podcasts: "podcasts?", Films: "film(?:s|making)?|cinema", "Public speaking": "public speaking|toastmasters",
  Climate: "climate|sustainability", Fintech: "fintech", "AI research": "ai research|research paper|publication",
};

export const ROLE_OPTIONS = [
  "Software Engineer", "Full-stack Engineer", "Backend Engineer", "Frontend Engineer", "ML / AI Engineer", "Data Scientist",
  "Data Analyst", "Product Manager", "Product Designer", "Founder's Office", "Growth / Marketing", "Business / Strategy",
];

/** Sector tags the user can pick: the DB's most common ones first. */
export const DOMAIN_OPTIONS = (() => {
  const count = new Map<string, number>();
  for (const s of startups) for (const t of s.sectors) count.set(t, (count.get(t) ?? 0) + 1);
  return [...count.entries()].sort((a, b) => b[1] - a[1]).slice(0, 20).map(([t]) => t);
})();

export const CITY_OPTIONS = [...new Set(startups.map((s) => s.city))].concat(["Remote"]);
