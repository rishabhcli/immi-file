import { NextRequest } from "next/server";

const AGENT_SERVICE_URL = process.env.AGENT_SERVICE_URL ?? "http://localhost:8000";

export async function GET(
  _request: NextRequest,
  { params }: { params: Promise<{ filingId: string }> }
) {
  try {
    const { filingId } = await params;
    const upstream = await fetch(
      `${AGENT_SERVICE_URL}/api/filing-events/${filingId}`,
      { headers: { Accept: "text/event-stream" } }
    );

    if (!upstream.ok || !upstream.body) {
      return new Response(
        JSON.stringify({ error: "Agent service unavailable" }),
        { status: upstream.status || 503, headers: { "Content-Type": "application/json" } }
      );
    }

    return new Response(upstream.body, {
      headers: {
        "Content-Type": "text/event-stream",
        "Cache-Control": "no-cache",
        "Connection": "keep-alive",
      },
    });
  } catch {
    return new Response(
      JSON.stringify({ error: "Agent service unavailable" }),
      { status: 503, headers: { "Content-Type": "application/json" } }
    );
  }
}
