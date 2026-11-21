import type { Category } from "./types";

export const CATEGORY_META: Record<
  Category,
  { label: string; singular: string; blurb: string; audience: "student" | "professional" | "both" }
> = {
  internships: {
    label: "Internships",
    singular: "Internship",
    blurb: "Paid and unpaid internships, remote and on-site.",
    audience: "student",
  },
  jobs: {
    label: "Jobs",
    singular: "Job",
    blurb: "Full-time, part-time and contract roles.",
    audience: "professional",
  },
  research: {
    label: "Research",
    singular: "Research program",
    blurb: "Summer research programs, fellowships and research roles.",
    audience: "both",
  },
  hackathons: {
    label: "Hackathons",
    singular: "Hackathon",
    blurb: "Online and in-person hackathons, filtered for you.",
    audience: "both",
  },
  scholarships: {
    label: "Scholarships",
    singular: "Scholarship",
    blurb: "Fully and partially funded scholarships worldwide.",
    audience: "student",
  },
  courses: {
    label: "Courses",
    singular: "Course",
    blurb: "Free and paid courses matched to your skill gaps.",
    audience: "both",
  },
  competitions: {
    label: "Coding Contests",
    singular: "Contest",
    blurb: "Codeforces, Kaggle, and LeetCode, CodeChef and AtCoder via CLIST.",
    audience: "both",
  },
  events: {
    label: "Events",
    singular: "Event",
    blurb: "DevFests, Build with AI days, workshops and meetups, many at Pakistani universities.",
    audience: "both",
  },
};

export function isCategory(v: string): v is Category {
  return v in CATEGORY_META;
}
