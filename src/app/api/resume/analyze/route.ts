import { NextResponse, type NextRequest } from "next/server";
import { analyzeResume, hasGeminiConfigured } from "@/lib/gemini";
import {
  extractResumeText,
  getResumeExtension,
  UnsupportedResumeFormatError,
} from "@/lib/resume-extract";
import { createAdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";

export const maxDuration = 120;

const MAX_FILE_BYTES = 10 * 1024 * 1024;

/**
 * Extracts pure text in memory from an uploaded .pdf, .doc, or .docx resume
 * (without saving the file anywhere) and extracts only the exact structured fields.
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
    const analysis = await analyzeResume(extractedText);

    const admin = process.env.SUPABASE_SERVICE_ROLE_KEY ? createAdminClient() : supabase;
    await admin
      .from("profiles")
      .upsert(
        { id: user.id, email: user.email ?? null, resume_path: null, resume_summary: null, ai_profile: analysis },
        { onConflict: "id" },
      );

    return NextResponse.json({ analysis });
  } catch (err) {
    console.error("resume analysis failed", err);
    const unconfigured = !hasGeminiConfigured();
    return NextResponse.json(
      {
        error: unconfigured
          ? "AI is not configured on the server"
          : "Could not analyze this CV right now. Please try again in a moment.",
      },
      { status: unconfigured ? 500 : 502 },
    );
  }
}
