import type { Category, OpportunityInput } from "../types";
import { proseDetails } from "../details";
import { extractTags } from "../skills";

/**
 * Hand-curated, recurring opportunities for categories that have no public API
 * (scholarships, research programs, flagship free courses). Deadlines change every
 * year, so we keep them null and point users to the official page.
 */
type Curated = {
  id: string;
  category: Category;
  title: string;
  organization: string;
  description: string;
  url: string;
  location: string;
  remote?: boolean;
  free?: boolean;
  reward?: string;
  extraTags?: string[];
};

const ITEMS: Curated[] = [
  // ---------------- Scholarships ----------------
  { id: "fulbright", category: "scholarships", title: "Fulbright Foreign Student Program", organization: "U.S. Department of State", description: "Fully funded master's and PhD study in the United States for graduate students, young professionals and artists from 160+ countries. Covers tuition, airfare, living stipend and health insurance.", url: "https://foreign.fulbrightonline.org/", location: "United States", reward: "Fully funded", extraTags: ["research", "engineering", "business"] },
  { id: "chevening", category: "scholarships", title: "Chevening Scholarships", organization: "UK Government (FCDO)", description: "Fully funded one-year master's degree at any UK university for future leaders with at least two years of work experience.", url: "https://www.chevening.org/scholarships/", location: "United Kingdom", reward: "Fully funded", extraTags: ["business"] },
  { id: "daad-epos", category: "scholarships", title: "DAAD Scholarships for Postgraduate Studies", organization: "DAAD", description: "Scholarships for master's and doctoral study in Germany across engineering, sciences, economics and development-related fields.", url: "https://www.daad.de/en/studying-in-germany/scholarships/", location: "Germany", reward: "Monthly stipend + tuition support", extraTags: ["engineering", "research"] },
  { id: "erasmus-mundus", category: "scholarships", title: "Erasmus Mundus Joint Master Scholarships", organization: "European Commission", description: "Study a joint master's programme in at least two European countries with a full scholarship covering tuition, travel and living costs.", url: "https://www.eacea.ec.europa.eu/scholarships/erasmus-mundus-catalogue_en", location: "Europe", reward: "Fully funded", extraTags: ["engineering", "data science", "ai"] },
  { id: "gates-cambridge", category: "scholarships", title: "Gates Cambridge Scholarship", organization: "University of Cambridge", description: "Full-cost scholarships for outstanding applicants from outside the UK to pursue a postgraduate degree at Cambridge.", url: "https://www.gatescambridge.org/", location: "Cambridge, UK", reward: "Full cost of study", extraTags: ["research"] },
  { id: "rhodes", category: "scholarships", title: "Rhodes Scholarship", organization: "Rhodes Trust", description: "Postgraduate study at the University of Oxford for young leaders, covering fees and a living stipend.", url: "https://www.rhodeshouse.ox.ac.uk/scholarships/the-rhodes-scholarship/", location: "Oxford, UK", reward: "Fully funded", extraTags: ["research"] },
  { id: "knight-hennessy", category: "scholarships", title: "Knight-Hennessy Scholars", organization: "Stanford University", description: "Full funding for any Stanford graduate degree, plus a leadership development programme.", url: "https://knight-hennessy.stanford.edu/", location: "Stanford, USA", reward: "Fully funded", extraTags: ["research", "business"] },
  { id: "mext", category: "scholarships", title: "MEXT Japanese Government Scholarship", organization: "Government of Japan", description: "Scholarships for undergraduate, research and graduate students to study at Japanese universities, including tuition, monthly allowance and airfare.", url: "https://www.studyinjapan.go.jp/en/planning/scholarships/", location: "Japan", reward: "Fully funded", extraTags: ["engineering", "research"] },
  { id: "commonwealth", category: "scholarships", title: "Commonwealth Master's Scholarships", organization: "Commonwealth Scholarship Commission", description: "Fully funded master's study in the UK for candidates from low and middle income Commonwealth countries.", url: "https://cscuk.fcdo.gov.uk/scholarships/commonwealth-masters-scholarships/", location: "United Kingdom", reward: "Fully funded", extraTags: ["sustainability", "healthcare"] },
  { id: "gks", category: "scholarships", title: "Global Korea Scholarship (GKS)", organization: "Government of Korea", description: "Undergraduate and graduate scholarships in South Korea with a year of Korean language training, tuition and monthly stipend.", url: "https://www.studyinkorea.go.kr/", location: "South Korea", reward: "Fully funded", extraTags: ["engineering"] },
  { id: "csc-china", category: "scholarships", title: "Chinese Government Scholarship (CSC)", organization: "China Scholarship Council", description: "Full and partial scholarships for international students for bachelor's, master's and doctoral study in China.", url: "https://www.campuschina.org/", location: "China", reward: "Full or partial", extraTags: ["engineering"] },
  { id: "google-gen", category: "scholarships", title: "Generation Google Scholarship", organization: "Google", description: "Scholarship for students in computer science and related fields from underrepresented groups, with networking and mentorship.", url: "https://buildyourfuture.withgoogle.com/scholarships", location: "Multiple regions", reward: "Tuition award", extraTags: ["javascript", "python", "ai", "beginner friendly"] },
  { id: "aga-khan", category: "scholarships", title: "Aga Khan Foundation International Scholarship", organization: "Aga Khan Foundation", description: "Postgraduate scholarships for outstanding students from select developing countries, offered as 50% grant and 50% loan.", url: "https://the.akdn/en/how-we-work/our-agencies/aga-khan-foundation/international-scholarship-programme", location: "Worldwide", reward: "50% grant / 50% loan" },
  { id: "hec-need", category: "scholarships", title: "HEC Need-Based Scholarship", organization: "Higher Education Commission, Pakistan", description: "Need-based scholarships for undergraduate and graduate students at participating public universities in Pakistan, covering tuition and living expenses.", url: "https://www.hec.gov.pk/english/scholarshipsgrants/", location: "Pakistan", reward: "Tuition + stipend" },

  { id: "australia-awards-pk", category: "scholarships", title: "Australia Awards Scholarships (Pakistan)", organization: "Australian Government", description: "Fully funded master's study at Australian universities for Pakistani citizens, administered through Australia Awards Pakistan. Check the official site for the current round, eligibility and deadline.", url: "https://australiaawardspakistan.org/", location: "Australia", reward: "Fully funded", extraTags: ["pakistan", "research", "engineering"] },
  { id: "stipendium-hungaricum", category: "scholarships", title: "Stipendium Hungaricum Scholarship", organization: "Government of Hungary", description: "Hungarian Government scholarship for bachelor's, master's and doctoral study in Hungary for applicants from partner countries. Pakistan's partner status and quotas are confirmed in each year's call.", url: "https://stipendiumhungaricum.hu/", location: "Hungary", reward: "Tuition-free + stipend", extraTags: ["engineering", "research"] },
  { id: "turkiye-burslari", category: "scholarships", title: "Türkiye Bursları Scholarships", organization: "Government of Türkiye", description: "Turkish Government scholarships for undergraduate, master's and doctoral study in Türkiye, open to international applicants. Check the official site for what is covered and this year's dates.", url: "https://www.turkiyeburslari.gov.tr/", location: "Türkiye", reward: "Fully funded", extraTags: ["engineering", "research"] },

  // ---------------- Research ----------------
  { id: "mitacs-globalink", category: "research", title: "Mitacs Globalink Research Internship", organization: "Mitacs", description: "12-week summer research internship at Canadian universities for senior undergraduates from partner countries. Travel and stipend covered.", url: "https://www.mitacs.ca/our-programs/globalink-research-internship-students/", location: "Canada", reward: "Funded", extraTags: ["engineering", "ai", "data science"] },
  { id: "daad-rise", category: "research", title: "DAAD RISE Germany", organization: "DAAD", description: "Summer research internships in Germany for undergraduates from North America, the UK and Ireland, working with PhD students.", url: "https://www.daad.de/rise/en/", location: "Germany", reward: "Monthly stipend", extraTags: ["engineering", "healthcare"] },
  { id: "caltech-surf", category: "research", title: "Caltech SURF Program", organization: "Caltech", description: "Summer Undergraduate Research Fellowships pairing students with Caltech mentors for a 10-week research project.", url: "https://sfp.caltech.edu/undergraduate-research/programs/surf", location: "Pasadena, USA", reward: "Stipend", extraTags: ["engineering", "ai"] },
  { id: "cern-summer", category: "research", title: "CERN Summer Student Programme", organization: "CERN", description: "Undergraduates in physics, computing and engineering join CERN research teams for 8-13 weeks with lectures from leading scientists.", url: "https://careers.cern/summer", location: "Geneva, Switzerland", reward: "Paid allowance + travel", extraTags: ["engineering", "c++", "python"] },
  { id: "epfl-summer", category: "research", title: "EPFL Excellence Research Internship", organization: "EPFL", description: "Research internships in EPFL laboratories for top-performing bachelor's and master's students in computer and communication sciences.", url: "https://www.epfl.ch/education/international/en/exchange/research-internships/", location: "Lausanne, Switzerland", reward: "Monthly stipend", extraTags: ["ai", "machine learning", "security"] },
  { id: "msr-internship", category: "research", title: "Microsoft Research Internships", organization: "Microsoft Research", description: "Research internships for PhD and some master's students across AI, systems, theory, HCI and more.", url: "https://www.microsoft.com/en-us/research/careers/", location: "Multiple", reward: "Paid position", extraTags: ["ai", "machine learning", "research"] },
  { id: "google-research-intern", category: "research", title: "Google Student Researcher Program", organization: "Google Research", description: "Paid research positions for BS, MS and PhD students working alongside Google researchers on real problems.", url: "https://www.google.com/about/careers/applications/jobs/results/?q=student%20researcher", location: "Multiple", reward: "Paid position", extraTags: ["ai", "machine learning", "python"] },
  { id: "oist-research", category: "research", title: "OIST Research Internship", organization: "Okinawa Institute of Science and Technology", description: "Research internships of 2-6 months at OIST labs for undergraduate and graduate students.", url: "https://admissions.oist.jp/research-internship", location: "Okinawa, Japan", reward: "Stipend + housing", extraTags: ["engineering", "ai"] },
  { id: "kaust-vsrp", category: "research", title: "KAUST Visiting Student Research Program", organization: "KAUST", description: "3-6 month research internships at KAUST for undergraduate and master's students with a monthly stipend.", url: "https://admissions.kaust.edu.sa/study/internships", location: "Thuwal, Saudi Arabia", reward: "Stipend + travel + housing", extraTags: ["ai", "engineering", "data science"] },
  { id: "gsoc", category: "research", title: "Google Summer of Code", organization: "Google", description: "Work on open source software with a mentor over the summer. Open to students and beginners in open source. Paid stipend.", url: "https://summerofcode.withgoogle.com/", location: "Online", remote: true, reward: "Stipend", extraTags: ["python", "javascript", "c++", "beginner friendly"] },
  { id: "outreachy", category: "research", title: "Outreachy Internships", organization: "Outreachy", description: "Paid, remote three-month internships in open source and open science for people subject to systemic bias.", url: "https://www.outreachy.org/", location: "Remote", remote: true, reward: "$7,000 stipend", extraTags: ["python", "javascript", "beginner friendly"] },
  { id: "lfx", category: "research", title: "LFX Mentorship", organization: "Linux Foundation", description: "Paid, remote mentorships on CNCF, Hyperledger and other Linux Foundation open source projects.", url: "https://mentorship.lfx.linuxfoundation.org/", location: "Remote", remote: true, reward: "Stipend", extraTags: ["go", "cloud", "devops", "blockchain"] },

  // ---------------- Courses ----------------
  { id: "cs50x", category: "courses", title: "CS50x: Introduction to Computer Science", organization: "Harvard University", description: "Harvard's introduction to computer science and programming: C, Python, SQL, HTML, CSS and JavaScript. Free with a free certificate.", url: "https://cs50.harvard.edu/x/", location: "Online", remote: true, reward: "Free certificate", extraTags: ["beginner friendly", "python", "sql", "algorithms"] },
  { id: "cs50ai", category: "courses", title: "CS50's Introduction to AI with Python", organization: "Harvard University", description: "Search, knowledge, optimization, machine learning and neural networks using Python.", url: "https://cs50.harvard.edu/ai/", location: "Online", remote: true, reward: "Free certificate", extraTags: ["ai", "python", "machine learning"] },
  { id: "fcc-rwd", category: "courses", title: "freeCodeCamp Responsive Web Design", organization: "freeCodeCamp", description: "Learn HTML and CSS by building projects. Fully free with a verified certification.", url: "https://www.freecodecamp.org/learn/2022/responsive-web-design/", location: "Online", remote: true, reward: "Free certification", extraTags: ["frontend", "beginner friendly"] },
  { id: "fcc-js", category: "courses", title: "freeCodeCamp JavaScript Algorithms and Data Structures", organization: "freeCodeCamp", description: "Core JavaScript, algorithm scripting and functional programming through hands-on projects.", url: "https://www.freecodecamp.org/learn/javascript-algorithms-and-data-structures-v8/", location: "Online", remote: true, reward: "Free certification", extraTags: ["javascript", "algorithms", "beginner friendly"] },
  { id: "odin", category: "courses", title: "The Odin Project — Full Stack JavaScript", organization: "The Odin Project", description: "Free, open-source full stack curriculum covering HTML, CSS, JavaScript, React and Node.js.", url: "https://www.theodinproject.com/paths/full-stack-javascript", location: "Online", remote: true, reward: "Free", extraTags: ["fullstack", "react", "node", "javascript"] },
  { id: "fastai", category: "courses", title: "Practical Deep Learning for Coders", organization: "fast.ai", description: "Free course for coders to apply deep learning to practical problems with PyTorch.", url: "https://course.fast.ai/", location: "Online", remote: true, reward: "Free", extraTags: ["machine learning", "ai", "python"] },
  { id: "hf-llm", category: "courses", title: "Hugging Face LLM Course", organization: "Hugging Face", description: "Learn transformers, fine-tuning and building with large language models using the Hugging Face ecosystem.", url: "https://huggingface.co/learn/llm-course", location: "Online", remote: true, reward: "Free", extraTags: ["ai", "machine learning", "python"] },
  { id: "mit-6006", category: "courses", title: "MIT 6.006 Introduction to Algorithms", organization: "MIT OpenCourseWare", description: "Full lecture videos, notes and problem sets for MIT's core algorithms course.", url: "https://ocw.mit.edu/courses/6-006-introduction-to-algorithms-spring-2020/", location: "Online", remote: true, reward: "Free", extraTags: ["algorithms", "python"] },
  { id: "google-ml-crash", category: "courses", title: "Machine Learning Crash Course", organization: "Google", description: "Fast-paced, practical introduction to machine learning with video lectures and interactive exercises.", url: "https://developers.google.com/machine-learning/crash-course", location: "Online", remote: true, reward: "Free", extraTags: ["machine learning", "ai", "beginner friendly"] },
  { id: "aws-skillbuilder", category: "courses", title: "AWS Cloud Practitioner Essentials", organization: "AWS Skill Builder", description: "Foundational AWS cloud concepts, services, security and pricing. Prepares for the Cloud Practitioner exam.", url: "https://skillbuilder.aws/", location: "Online", remote: true, reward: "Free course · paid exam", extraTags: ["cloud", "beginner friendly"] },
  { id: "kaggle-learn", category: "courses", title: "Kaggle Learn Micro-Courses", organization: "Kaggle", description: "Short hands-on courses in Python, pandas, SQL, machine learning and data visualization with free certificates.", url: "https://www.kaggle.com/learn", location: "Online", remote: true, reward: "Free certificates", extraTags: ["data science", "python", "sql", "beginner friendly"] },
  { id: "google-data-analytics", category: "courses", title: "Google Data Analytics Professional Certificate", organization: "Google · Coursera", description: "Job-ready data analytics program covering spreadsheets, SQL, R and Tableau. Requires a Coursera subscription for the certificate.", url: "https://www.coursera.org/professional-certificates/google-data-analytics", location: "Online", remote: true, free: false, reward: "Paid certificate", extraTags: ["data science", "sql"] },
  { id: "deeplearning-ml", category: "courses", title: "Machine Learning Specialization", organization: "DeepLearning.AI · Stanford", description: "Andrew Ng's foundational machine learning specialization. Free to audit; certificate requires subscription.", url: "https://www.coursera.org/specializations/machine-learning-introduction", location: "Online", remote: true, free: false, reward: "Paid certificate · free audit", extraTags: ["machine learning", "ai", "python"] },
  { id: "meta-frontend", category: "courses", title: "Meta Front-End Developer Professional Certificate", organization: "Meta · Coursera", description: "HTML, CSS, JavaScript, React and UX fundamentals from Meta engineers.", url: "https://www.coursera.org/professional-certificates/meta-front-end-developer", location: "Online", remote: true, free: false, reward: "Paid certificate", extraTags: ["frontend", "react", "javascript"] },
  { id: "google-cyber", category: "courses", title: "Google Cybersecurity Professional Certificate", organization: "Google · Coursera", description: "Entry-level cybersecurity skills including Python, Linux, SQL and SIEM tools.", url: "https://www.coursera.org/professional-certificates/google-cybersecurity", location: "Online", remote: true, free: false, reward: "Paid certificate", extraTags: ["security", "python", "beginner friendly"] },

  { id: "piaic", category: "courses", title: "PIAIC: AI, Cloud and Web 3.0 Programmes", organization: "Presidential Initiative for AI & Computing", description: "Government-backed training programmes in artificial intelligence, cloud-native computing and Web 3.0 for students in Pakistan, admitted in batches. Check the official site for fees and the next intake.", url: "https://www.piaic.org/", location: "Pakistan", free: false, reward: "See official site for fees", extraTags: ["pakistan", "ai", "cloud", "python"] },
  { id: "navttc", category: "courses", title: "NAVTTC Skills Programmes", organization: "National Vocational & Technical Training Commission", description: "Government skills-training schemes in IT and technical trades across Pakistan, announced in batches. Check the official site for open calls and eligibility.", url: "https://navttc.gov.pk/", location: "Pakistan", reward: "Government-funded", extraTags: ["pakistan", "beginner friendly"] },
  { id: "erozgaar", category: "courses", title: "e-Rozgaar Freelancing Training", organization: "Punjab Information Technology Board", description: "Freelancing and digital-skills training run by PITB at centres across Punjab. Check the official site for the next batch and how to apply.", url: "https://erozgaar.pitb.gov.pk/", location: "Punjab, Pakistan", reward: "Free", extraTags: ["pakistan", "punjab", "beginner friendly"] },
  { id: "softec", category: "events", title: "SOFTEC — Software Exhibition & Competition", organization: "FAST-NUCES Lahore", description: "Annual student tech festival at FAST-NUCES Lahore with programming competitions, a hackathon-style project exhibition and other contests. Dates and registration for each edition are posted on the official site.", url: "https://softecnu.org/", location: "Lahore, Pakistan", reward: "Prizes", extraTags: ["pakistan", "lahore", "university", "algorithms"] },

  // ---------------- Competitions (recurring, no API) ----------------
  { id: "icpc-asia-topi", category: "competitions", title: "ICPC Asia Topi Regional Contest", organization: "ICPC · GIK Institute", description: "ICPC regional round hosted at the Ghulam Ishaq Khan Institute, Topi, for university teams of three. The route for Pakistani teams toward the ICPC World Finals.", url: "https://icpc.global/regionals/finder/Asia-Topi-2026", location: "Topi, Pakistan", reward: "Medals + World Finals slots", extraTags: ["pakistan", "topi", "university", "algorithms", "c++"] },
  { id: "icpc", category: "competitions", title: "ICPC International Collegiate Programming Contest", organization: "ICPC Foundation", description: "The oldest and most prestigious team programming competition for university students, with regional rounds worldwide.", url: "https://icpc.global/", location: "Worldwide", reward: "Medals + prizes", extraTags: ["algorithms", "c++"] },
  { id: "kaggle-comps", category: "competitions", title: "Kaggle Competitions", organization: "Kaggle", description: "Machine learning and data science competitions with cash prizes, from beginner playgrounds to research challenges.", url: "https://www.kaggle.com/competitions", location: "Online", remote: true, reward: "Cash prizes", extraTags: ["machine learning", "data science", "python"] },
  { id: "picoctf", category: "competitions", title: "picoCTF", organization: "Carnegie Mellon University", description: "Free capture-the-flag cybersecurity competition and practice platform for students.", url: "https://picoctf.org/", location: "Online", remote: true, reward: "Prizes", extraTags: ["security", "beginner friendly"] },
];

function curatedDetails(i: Curated) {
  const d = proseDetails(i.description);
  // Money first: the entry's own reward text ("Fully funded", "Paid certificate · free audit"),
  // else what the description says (funding), else the cost.
  const money = i.reward ?? d.funding ?? (i.free === false ? "Paid" : "Free");
  const where = /online|remote/i.test(i.location) ? "Online" : i.location;
  const lines = [
    [money, i.category === "courses" ? null : where].filter(Boolean).join(" · "),
    [d.level, d.duration].filter(Boolean).join(" · "),
    d.eligibility ? `For ${d.eligibility.replace(/[,\s]+$/, "")}` : null,
    // Sentences from the entry, skipping any that only repeat who it is for.
    ...i.description
      .split(/(?<=[.!?])\s+/)
      .map((x) => x.trim().replace(/\.$/, ""))
      .filter((x) => !d.eligibility || !x.toLowerCase().includes(d.eligibility.toLowerCase().slice(0, 40))),
  ];
  const points = [...new Set(lines.filter((x): x is string => !!x && x.length > 2))].slice(0, 3);
  return { ...d, points: points.map((p) => (p.length > 100 ? `${p.slice(0, 99).trimEnd()}…` : p)) };
}

export function getCurated(): OpportunityInput[] {
  return ITEMS.map((i) => ({
    source: "curated",
    external_id: i.id,
    category: i.category,
    title: i.title,
    organization: i.organization,
    description: i.description,
    url: i.url,
    logo_url: null,
    location: i.location,
    is_remote: i.remote ?? /online|remote/i.test(i.location),
    is_free: i.free ?? true,
    reward: i.reward ?? null,
    tags: [...new Set([...extractTags(i.title, i.description), ...(i.extraTags ?? [])])],
    // Facts read from the entry's own text and fields (level, funding, who it is for, cost).
    details: curatedDetails(i),
    starts_at: null,
    deadline: null,
    posted_at: null,
  }));
}
