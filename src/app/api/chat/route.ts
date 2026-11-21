import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import { streamChatWithAssistant } from "@/lib/gemini";
import { buildMatcher } from "@/lib/matching";
import { getTopMatches } from "@/lib/queries";
import { createClient } from "@/lib/supabase/server";
import type { Opportunity, Profile } from "@/lib/types";

export const maxDuration = 120;

const Body = z.object({
  opportunityId: z.string().min(1).nullish(),
  score: z.number().min(0).max(100).optional(),
  reasons: z.array(z.string().max(200)).max(10).optional(),
  messages: z
    .array(
      z.object({
        role: z.enum(["user", "assistant"]),
        content: z.string().trim().min(1).max(4000),
      }),
    )
    .min(1)
    .max(30),
});

/**
 * Streaming Gemini Career Coach endpoint.
 * Streams tokens progressively as Gemini generates them, comparing the signed-in user's
 * full profile against either a selected opportunity or their top matched opportunities.
 */
export async function POST(request: NextRequest) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ error: "Not signed in" }, { status: 401 });

  const parsed = Body.safeParse(await request.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? "Invalid chat request" },
      { status: 400 },
    );
  }

  const { opportunityId, score, reasons, messages } = parsed.data;
  if (messages[messages.length - 1]?.role !== "user") {
    return NextResponse.json({ error: "Last message must be from the user" }, { status: 400 });
  }

  const { data: profileData, error: profileErr } = await supabase
    .from("profiles")
    .select("*")
    .eq("id", user.id)
    .single();
  if (profileErr || !profileData) {
    return NextResponse.json({ error: "Profile not found" }, { status: 404 });
  }
  const profile = profileData as Profile;

  let opportunity: (Opportunity & { score?: number; reasons?: string[] }) | null = null;
  let topMatches:
    | Array<
        Pick<
          Opportunity,
          "title" | "organization" | "category" | "location" | "is_remote" | "reward" | "deadline" | "tags"
        > & { score: number }
      >
    | undefined;

  if (opportunityId) {
    const { data: oppData, error: oppErr } = await supabase
      .from("opportunities")
      .select("*")
      .eq("id", opportunityId)
      .single();
    if (oppErr || !oppData) {
      return NextResponse.json({ error: "Opportunity not found" }, { status: 404 });
    }
    const opp = oppData as Opportunity;
    const computed = typeof score === "number" ? { score, reasons: reasons ?? [] } : buildMatcher(profile)(opp);
    opportunity = { ...opp, score: computed.score, reasons: reasons?.length ? reasons : computed.reasons };
  } else {
    try {
      topMatches = await getTopMatches(supabase, user.id, 12);
    } catch {
      topMatches = [];
    }
  }

  const gen = streamChatWithAssistant(
    { profile, opportunity, topMatches, messages },
    request.signal,
  );

  // Pull the first chunk before starting HTTP 200 so configuration/API failures return a proper JSON error status.
  let firstChunk: IteratorResult<string>;
  try {
    firstChunk = await gen.next();
  } catch (err) {
    console.error("chat stream init failed", err);
    const msg = String(err);
    const status = /API key|GEMINI_API_KEY/i.test(msg) ? 500 : 502;
    return NextResponse.json(
      {
        error:
          status === 500
            ? "AI is not configured on the server"
            : "Wayfind Assistant is temporarily unavailable. Please try again.",
      },
      { status },
    );
  }

  const encoder = new TextEncoder();
  const stream = new ReadableStream<Uint8Array>({
    async start(controller) {
      try {
        if (!firstChunk.done && firstChunk.value) {
          controller.enqueue(encoder.encode(firstChunk.value));
        }
        for await (const chunk of gen) {
          if (request.signal.aborted) break;
          controller.enqueue(encoder.encode(chunk));
        }
        controller.close();
      } catch (err) {
        if (!request.signal.aborted) {
          console.error("chat stream error", err);
        }
        controller.close();
      }
    },
    cancel() {
      void gen.return(undefined);
    },
  });

  return new Response(stream, {
    headers: {
      "Content-Type": "text/plain; charset=utf-8",
      "Cache-Control": "no-cache, no-transform",
      "X-Accel-Buffering": "no",
    },
  });
}
