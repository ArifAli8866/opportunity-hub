import { NextResponse, type NextRequest } from "next/server";
import { analyzeResume } from "@/lib/gemini";
import {
  extractResumeText,
  getResumeExtension,
  UnsupportedResumeFormatError,
} from "@/lib/resume-extract";
import { createClient } from "@/lib/supabase/server";

export const maxDuration = 120;

const MAX_FILE_BYTES = 10 * 1024 * 1024;

function parseInterests(formData: FormData): string[] | undefined {
  const raw = formData.getAll("interests").filter((v): v is string => typeof v === "string");
  if (!raw.length) return undefined;
  if (raw.length === 1) {
    try {
      const parsed = JSON.parse(raw[0]);
      if (Array.isArray(parsed)) {
        const list = parsed.filter((x): x is string => typeof x === "string" && x.trim().length > 0);
        return list.length ? list : undefined;
      }
    } catch {
      // Treat as single interest string
    }
  }
  const list = raw.map((s) => s.trim()).filter(Boolean);
  return list.length ? list : undefined;
}

/**
 * Extracts pure text in memory from an uploaded .pdf, .doc, or .docx resume
 * (without saving the file anywhere) and sends only the extracted text to Gemini.
 */
export async function POST(request: NextRequest) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ error: "Not signed in" }, { status: 401 });

  const formData = await request.formData().catch(() => null);
  if (!formData) {
    return NextResponse.json({ error: "Invalid request. Upload a resume file as multipart/form-data." }, { status: 400 });
  }

  const file = formData.get("file");
  if (!(file instanceof File)) {
    return NextResponse.json({ error: "Missing resume file" }, { status: 400 });
  }

  if (!getResumeExtension(file.name)) {
    return NextResponse.json(
      { error: "Unsupported file type. Only .pdf, .doc, and .docx files are supported." },
      { status: 415 },
    );
  }

  if (file.size === 0) {
    return NextResponse.json({ error: "That document is empty." }, { status: 422 });
  }

  if (file.size > MAX_FILE_BYTES) {
    return NextResponse.json({ error: "File is over the 10 MB limit." }, { status: 413 });
  }

  const goalsRaw = formData.get("goals");
  const goals = typeof goalsRaw === "string" && goalsRaw.trim() ? goalsRaw.trim() : undefined;
  const interests = parseInterests(formData);

  const buf = Buffer.from(await file.arrayBuffer());

  let extractedText: string;
  try {
    extractedText = await extractResumeText(buf, file.name);
  } catch (err) {
    if (err instanceof UnsupportedResumeFormatError) {
      return NextResponse.json({ error: err.message }, { status: 415 });
    }
    console.error("resume text extraction failed", err);
    return NextResponse.json(
      { error: "Could not extract text from this document. Please check that the file is a valid .pdf, .doc, or .docx." },
      { status: 422 },
    );
  }

  if (!extractedText.trim()) {
    return NextResponse.json(
      { error: "That document looks empty or contains no readable text." },
      { status: 422 },
    );
  }

  try {
    const analysis = await analyzeResume(extractedText, { goals, interests });

    await supabase
      .from("profiles")
      .update({ resume_path: null, resume_summary: analysis.summary, ai_profile: analysis })
      .eq("id", user.id);

    return NextResponse.json({ analysis });
  } catch (err) {
    console.error("resume analysis failed", err);
    const msg = String(err);
    const status = /API key|GEMINI_API_KEY/i.test(msg) ? 500 : 502;
    return NextResponse.json(
      { error: status === 500 ? "AI is not configured on the server" : "The AI could not analyze this resume. Please try again." },
      { status },
    );
  }
}
