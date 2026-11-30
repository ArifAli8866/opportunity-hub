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
  containerization: "docker",
  cicd: "ci/cd",
  "ci cd": "ci/cd",
  "continuous integration": "ci/cd",
  "continuous deployment": "ci/cd",
  "continuous delivery": "ci/cd",
  "google cloud": "gcp",
  "google cloud platform": "gcp",
  "gcp cloud": "gcp",
  "amazon web services": "aws",
  "aws cloud": "aws",
  "amazon aws": "aws",
  "microsoft azure": "azure",
  "azure cloud": "azure",
  "cloud computing": "cloud",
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
  "rest api": "rest api",
  "rest apis": "rest api",
  "restful api": "rest api",
  "restful apis": "rest api",
  graphql: "graphql",
  "spring boot": "spring",
  "react native": "react native",
  "system architecture": "system design",
  "distributed systems": "system design",
  "micro services": "microservices",
  "unit testing": "testing",
  "automated testing": "testing",
  "software testing": "testing",
  "sql databases": "sql",
  "relational databases": "sql",
  "linux administration": "linux",
  "shell scripting": "linux",
  powerbi: "power bi",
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
  rag: ["llm", "genai", "ai"],
  huggingface: ["nlp", "llm", "machine learning", "ai", "python"],
  mlops: ["machine learning", "devops", "cloud"],
  llm: ["ai", "genai", "machine learning", "nlp"],
  genai: ["ai", "llm", "machine learning"],
  nlp: ["ai", "machine learning"],
  "computer vision": ["ai", "machine learning", "deep learning"],
  "deep learning": ["machine learning", "ai"],
  "machine learning": ["ai", "data science"],
  "data science": ["analytics", "statistics", "python"],
  "data engineering": ["sql", "backend", "data science"],
  spark: ["data engineering", "data science", "python"],
  airflow: ["data engineering", "python"],
  kafka: ["data engineering", "backend"],
  tableau: ["data science"],
  "power bi": ["data science"],
  postgresql: ["sql", "backend"],
  mysql: ["sql", "backend"],
  mongodb: ["backend"],
  redis: ["backend"],
  supabase: ["postgresql", "sql", "backend"],
  firebase: ["backend", "cloud"],
  graphql: ["backend"],
  "rest api": ["backend"],
  microservices: ["backend", "system design"],
  "system design": ["backend", "cloud"],
  aws: ["cloud", "devops"],
  gcp: ["cloud", "devops"],
  azure: ["cloud", "devops"],
  docker: ["devops", "cloud"],
  kubernetes: ["devops", "cloud", "docker"],
  terraform: ["devops", "cloud"],
  "ci/cd": ["devops", "cloud"],
  "github actions": ["ci/cd", "devops"],
  jenkins: ["ci/cd", "devops"],
  linux: ["devops", "backend", "security"],
  jest: ["testing", "javascript"],
  pytest: ["testing", "python"],
  cypress: ["testing", "frontend"],
  playwright: ["testing", "frontend"],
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

/** Reverse index: canonical skill -> all surface aliases (for word-boundary prose matching). */
const REVERSE_ALIASES: Map<string, string[]> = (() => {
  const map = new Map<string, Set<string>>();
  for (const [alias, canon] of Object.entries(SKILL_ALIASES)) {
    let set = map.get(canon);
    if (!set) {
      set = new Set([canon]);
      map.set(canon, set);
    }
    set.add(alias);
  }
  const out = new Map<string, string[]>();
  for (const [k, v] of map) out.set(k, [...v]);
  return out;
})();

/** Ambiguous short skills that must not match plain English words in course descriptions. */
const SAFE_PROSE_PATTERNS: Record<string, RegExp> = {
  go: /(^|[^a-z0-9+#])(golang|go\s+programming|go\s+language|go\s+developer|go\s+engineer)($|[^a-z0-9+#])/i,
  r: /(^|[^a-z0-9+#])(r\s+programming|r\s+language|rstudio|using\s+r|sql,\s*r)($|[^a-z0-9+#])/i,
  c: /(^|[^a-z0-9+#])(c\s+programming|c\s+language|c,\s*python|c\/c\+\+)($|[^a-z0-9+#])/i,
};

const SKILL_REGEX_CACHE = new Map<string, RegExp>();

function escapeRegex(s: string): string {
  return s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function getSkillRegex(canon: string): RegExp | null {
  const existing = SKILL_REGEX_CACHE.get(canon);
  if (existing) return existing;

  if (SAFE_PROSE_PATTERNS[canon]) {
    SKILL_REGEX_CACHE.set(canon, SAFE_PROSE_PATTERNS[canon]!);
    return SAFE_PROSE_PATTERNS[canon]!;
  }

  const terms = (REVERSE_ALIASES.get(canon) ?? [canon]).filter((t) => t.length >= 2);
  if (terms.length === 0) return null;

  const pattern = terms.map((t) => escapeRegex(t).replace(/\s+/g, "\\s+")).join("|");
  const re = new RegExp(`(^|[^a-z0-9+#])(?:${pattern})($|[^a-z0-9+#])`, "i");
  SKILL_REGEX_CACHE.set(canon, re);
  return re;
}

export function isDomainSkill(skill: string): boolean {
  const canon = canonicalizeSkill(skill);
  return Boolean(canon) && DOMAIN_SET.has(canon);
}

export function getSkillParents(skill: string): string[] {
  const canon = canonicalizeSkill(skill);
  return canon ? (SKILL_PARENTS[canon] ?? []) : [];
}

/** Word/symbol-boundary match for a canonical skill (and its aliases) inside free text. */
export function matchesSkillInText(text: string | null | undefined, rawSkill: string): boolean {
  if (!text) return false;
  const canon = canonicalizeSkill(rawSkill);
  if (!canon) return false;
  const re = getSkillRegex(canon);
  return re ? re.test(text) : false;
}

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
