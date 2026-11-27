import { extractTags } from "@/lib/skills";

/** Canonical alias mapping for specific technical & domain skills. */
const SKILL_ALIASES: Record<string, string> = {
  js: "javascript",
  ecmascript: "javascript",
  ts: "typescript",
  py: "python",
  python3: "python",
  "react.js": "react",
  reactjs: "react",
  "next.js": "nextjs",
  "next js": "nextjs",
  "vue.js": "vue",
  vuejs: "vue",
  "node.js": "node",
  nodejs: "node",
  expressjs: "express",
  "express.js": "express",
  postgres: "postgresql",
  "postgre sql": "postgresql",
  mongo: "mongodb",
  "tailwind css": "tailwind",
  tailwindcss: "tailwind",
  "scikit-learn": "scikit",
  sklearn: "scikit",
  "artificial intelligence": "ai",
  "generative ai": "genai",
  "large language models": "llm",
  llms: "llm",
  "machine learning/ai": "machine learning",
  ml: "machine learning",
  dl: "deep learning",
  "computer vision": "computer vision",
  "comp vision": "computer vision",
  "computer-vision": "computer vision",
  "natural language processing": "nlp",
  "data structures": "algorithms",
  "data structures and algorithms": "algorithms",
  dsa: "algorithms",
  "competitive programming": "algorithms",
  golang: "go",
  cpp: "c++",
  "c/c++": "c++",
  dotnet: "c#",
  ".net": "c#",
  "asp.net": "c#",
  k8s: "kubernetes",
  "ci/cd": "devops",
  "google cloud": "gcp",
  "google cloud platform": "gcp",
  "amazon web services": "aws",
  "microsoft azure": "azure",
  "front-end": "frontend",
  "front end": "frontend",
  "back-end": "backend",
  "back end": "backend",
  "full-stack": "fullstack",
  "full stack": "fullstack",
  cybersecurity: "security",
  infosec: "security",
  "ui/ux": "design",
  "ux design": "design",
  "ui design": "design",
  "product management": "product",
  "rest api": "backend",
  "restful apis": "backend",
  graphql: "backend",
  "spring boot": "spring",
  "react native": "react native",
};

/** Parent skills & domains implied when a user knows a specific technology. */
const SKILL_PARENTS: Record<string, string[]> = {
  nextjs: ["react", "typescript", "javascript", "frontend", "fullstack"],
  react: ["javascript", "frontend"],
  vue: ["javascript", "frontend"],
  angular: ["typescript", "javascript", "frontend"],
  tailwind: ["css", "frontend"],
  typescript: ["javascript"],
  node: ["javascript", "backend"],
  express: ["node", "javascript", "backend"],
  nestjs: ["node", "typescript", "backend"],
  django: ["python", "backend"],
  flask: ["python", "backend"],
  fastapi: ["python", "backend"],
  spring: ["java", "backend"],
  laravel: ["php", "backend"],
  rails: ["ruby", "backend"],
  pytorch: ["python", "machine learning", "deep learning", "ai"],
  tensorflow: ["python", "machine learning", "deep learning", "ai"],
  scikit: ["python", "machine learning", "data science"],
  pandas: ["python", "data science"],
  numpy: ["python", "data science"],
  langchain: ["python", "llm", "ai", "genai"],
  langgraph: ["python", "llm", "ai", "genai"],
  llm: ["ai", "genai", "machine learning", "nlp"],
  genai: ["ai", "llm", "machine learning"],
  nlp: ["ai", "machine learning"],
  "computer vision": ["ai", "machine learning", "deep learning"],
  "deep learning": ["machine learning", "ai"],
  "machine learning": ["ai", "data science"],
  "data science": ["analytics", "statistics", "python"],
  "data engineering": ["sql", "backend", "data science"],
  postgresql: ["sql", "backend"],
  mysql: ["sql", "backend"],
  mongodb: ["backend"],
  supabase: ["postgresql", "sql", "backend"],
  firebase: ["backend", "cloud"],
  aws: ["cloud", "devops"],
  gcp: ["cloud", "devops"],
  azure: ["cloud", "devops"],
  docker: ["devops", "cloud"],
  kubernetes: ["devops", "cloud", "docker"],
  terraform: ["devops", "cloud"],
  flutter: ["mobile", "frontend"],
  "react native": ["mobile", "react", "javascript"],
  android: ["mobile", "kotlin", "java"],
  ios: ["mobile", "swift"],
  kotlin: ["mobile", "java"],
  swift: ["mobile"],
  solidity: ["blockchain", "web3"],
  web3: ["blockchain"],
  figma: ["design", "frontend"],
  unity: ["gaming", "c#"],
  unreal: ["gaming", "c++"],
  robotics: ["hardware", "engineering"],
  iot: ["hardware", "embedded"],
  embedded: ["hardware", "c++"],
};

const DOMAIN_SET = new Set([
  "ai",
  "machine learning",
  "data science",
  "data engineering",
  "frontend",
  "backend",
  "fullstack",
  "mobile",
  "cloud",
  "devops",
  "security",
  "blockchain",
  "design",
  "product",
  "marketing",
  "sales",
  "finance",
  "hardware",
  "gaming",
  "algorithms",
  "research",
  "healthcare",
  "education",
  "sustainability",
  "engineering",
  "business",
]);

export function canonicalizeSkill(raw: string): string {
  const clean = raw
    .toLowerCase()
    .replace(/[()[\]]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
  if (!clean) return "";
  return SKILL_ALIASES[clean] ?? clean;
}

export function expandSkillSet(rawSkills: string[]): {
  exact: Set<string>;
  expanded: Set<string>;
  derivedDomains: Set<string>;
} {
  const exact = new Set<string>();
  const expanded = new Set<string>();
  const derivedDomains = new Set<string>();

  for (const raw of rawSkills) {
    let canon = canonicalizeSkill(raw);
    if (!canon) continue;

    // Disambiguate ambiguous acronym 'cv': only treat as 'computer vision' if AI/vision context exists
    if (canon === "cv") {
      const hasVisionContext = rawSkills.some((s) =>
        /\b(?:ai|ml|machine\s+learning|deep\s+learning|yolo|opencv|image\s+processing|vision|cnn|pytorch|tensorflow)\b/i.test(s),
      );
      if (hasVisionContext) {
        canon = "computer vision";
      } else {
        continue; // Discard 'cv' as it refers to a resume/curriculum vitae
      }
    }

    exact.add(canon);
    expanded.add(canon);
    if (DOMAIN_SET.has(canon)) derivedDomains.add(canon);

    // Also run existing regex-based canonical extractor on raw phrases.
    for (const tag of extractTags(raw)) {
      const tagCanon = canonicalizeSkill(tag);
      exact.add(tagCanon);
      expanded.add(tagCanon);
      if (DOMAIN_SET.has(tagCanon)) derivedDomains.add(tagCanon);
    }

    // Add parent skills / domains to expanded set.
    const parents = SKILL_PARENTS[canon];
    if (parents) {
      for (const p of parents) {
        expanded.add(p);
        if (DOMAIN_SET.has(p)) derivedDomains.add(p);
      }
    }
  }

  return { exact, expanded, derivedDomains };
}

/**
 * Returns a credit in [0, 1] for how well the user satisfies a single skill requirement:
 *   1.0 -> exact or canonical alias match
 *   0.65 -> implied via parent/child skill graph (e.g. knows Next.js & listing asks for React/Frontend)
 *   0.0 -> not matched
 */
export function scoreSkillMatch(rawReq: string, userExact: Set<string>, userExpanded: Set<string>): number {
  const canon = canonicalizeSkill(rawReq);
  if (!canon) return 0;

  if (userExact.has(canon)) return 1.0;

  // Check if any canonical tag inside a multi-word requirement matches directly.
  const extracted = extractTags(rawReq).map(canonicalizeSkill);
  for (const tag of extracted) {
    if (userExact.has(tag)) return 0.9;
  }

  if (userExpanded.has(canon)) return 0.65;

  // Check if the required skill's parents overlap user's exact stack (sibling/parent credit).
  const reqParents = SKILL_PARENTS[canon];
  if (reqParents) {
    for (const parent of reqParents) {
      if (userExact.has(parent)) return 0.55;
    }
  }

  for (const tag of extracted) {
    if (userExpanded.has(tag)) return 0.55;
  }

  return 0;
}

const COUNTRY_ALIASES: Record<string, string> = {
  pk: "pakistan",
  pak: "pakistan",
  "islamic republic of pakistan": "pakistan",
  us: "united states",
  usa: "united states",
  "u.s.": "united states",
  "u.s.a.": "united states",
  "united states of america": "united states",
  america: "united states",
  uk: "united kingdom",
  "u.k.": "united kingdom",
  britain: "united kingdom",
  "great britain": "united kingdom",
  england: "united kingdom",
  uae: "united arab emirates",
  "u.a.e.": "united arab emirates",
  dubai: "united arab emirates",
  de: "germany",
  deutschland: "germany",
  eu: "european union",
  europe: "european union",
  ca: "canada",
  au: "australia",
  in: "india",
  sg: "singapore",
  nl: "netherlands",
  fr: "france",
  es: "spain",
  it: "italy",
  ch: "switzerland",
  se: "sweden",
  jp: "japan",
  cn: "china",
  sa: "saudi arabia",
  ksa: "saudi arabia",
  tr: "turkey",
  turkiye: "turkey",
  bd: "bangladesh",
  lk: "sri lanka",
  np: "nepal",
  eg: "egypt",
  ng: "nigeria",
  ke: "kenya",
  my: "malaysia",
  id: "indonesia",
  ph: "philippines",
  vn: "vietnam",
  pl: "poland",
  ro: "romania",
  ua: "ukraine",
  ee: "estonia",
  ie: "ireland",
  qa: "qatar",
  kw: "kuwait",
  bh: "bahrain",
  om: "oman",
  br: "brazil",
  global: "worldwide",
  anywhere: "worldwide",
  international: "worldwide",
  all: "worldwide",
};

const EU_COUNTRIES = new Set([
  "germany",
  "france",
  "netherlands",
  "spain",
  "italy",
  "sweden",
  "poland",
  "austria",
  "belgium",
  "ireland",
  "portugal",
  "finland",
  "denmark",
  "czech republic",
  "czechia",
  "greece",
  "hungary",
  "romania",
  "european union",
]);

export function canonicalizeCountry(raw: string | null | undefined): string {
  if (!raw) return "";
  const clean = raw
    .toLowerCase()
    .replace(/[.,()]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
  if (!clean) return "";
  return COUNTRY_ALIASES[clean] ?? clean;
}

export function isEuCountry(country: string | null | undefined): boolean {
  const c = canonicalizeCountry(country);
  return !!c && EU_COUNTRIES.has(c);
}

const STOPWORDS = new Set([
  "the", "and", "for", "with", "that", "this", "from", "into", "your", "our", "are", "you", "will", "have", "has",
  "want", "looking", "seeking", "build", "work", "working", "role", "roles", "team", "teams", "using", "about",
  "more", "best", "good", "strong", "great", "opportunity", "opportunities", "career", "grow", "learn", "learning",
  "experience", "skills", "field", "area", "related", "projects", "project", "based", "open", "apply", "join",
  "student", "students", "graduate", "professional", "engineer", "developer", "intern", "internship", "job", "jobs",
]);

export function tokenizeKeywords(text: string | null | undefined): string[] {
  if (!text) return [];
  return [
    ...new Set(
      text
        .toLowerCase()
        .replace(/[^a-z0-9+#\s/-]/g, " ")
        .split(/[\s/,-]+/)
        .map((t) => t.trim())
        .filter((t) => t.length >= 3 && !STOPWORDS.has(t)),
    ),
  ];
}
