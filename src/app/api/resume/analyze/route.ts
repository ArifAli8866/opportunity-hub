import { NextResponse, type NextRequest } from "next/server";
import mammoth from "mammoth";
import { z } from "zod";
import { analyzeResume } from "@/lib/gemini";
import { createClient } from "@/lib/supabase/server";

export const maxDuration = 120;

const Body = z.object({
  path: z.string().min(1),
  goals: z.string().optional(),
  interests: z.array(z.string()).optional(),
});

const INLINE_TYPES: Record<string, string> = {
  pdf: "application/pdf",
  png: "image/png",
  jpg: "image/jpeg",
  jpeg: "image/jpeg",
  webp: "image/webp",
};

/** Reads an uploaded resume from Supabase Storage and returns a structured profile from Gemini. */
export async function POST(request: NextRequest) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ error: "Not signed in" }, { status: 401 });

  const parsed = Body.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "Invalid request" }, { status: 400 });
  const { path, goals, interests } = parsed.data;
  if (!path.startsWith(`${user.id}/`)) return NextResponse.json({ error: "Forbidden" }, { status: 403 });

  const { data: blob, error } = await supabase.storage.from("resumes").download(path);
  if (error || !blob) return NextResponse.json({ error: "Could not read the uploaded file" }, { status: 404 });

  const ext = path.split(".").pop()!.toLowerCase();
  const buf = Buffer.from(await blob.arrayBuffer());

  try {
    let analysis;
    if (INLINE_TYPES[ext]) {
      analysis = await analyzeResume(
        { file: { mimeType: INLINE_TYPES[ext], base64: buf.toString("base64") } },
        { goals, interests },
      );
    } else if (ext === "docx") {
      const { value } = await mammoth.extractRawText({ buffer: buf });
      if (!value.trim()) return NextResponse.json({ error: "That document looks empty" }, { status: 422 });
      analysis = await analyzeResume({ text: value }, { goals, interests });
    } else if (ext === "txt" || ext === "md") {
      analysis = await analyzeResume({ text: buf.toString("utf8") }, { goals, interests });
    } else {
      return NextResponse.json({ error: "Unsupported file type. Use PDF, DOCX, TXT or an image." }, { status: 415 });
    }

    await supabase
      .from("profiles")
      .update({ resume_path: path, resume_summary: analysis.summary, ai_profile: analysis })
      .eq("id", user.id);

    return NextResponse.json({ analysis });
  } catch (err) {
    console.error("resume analysis failed", err);
    const msg = String(err);
    const status = /API key|GEMINI_API_KEY/i.test(msg) ? 500 : 502;
    return NextResponse.json(
      { error: status === 500 ? "AI is not configured on the server" : "The AI could not read this resume. Try another format." },
      { status },
    );
  }
}
