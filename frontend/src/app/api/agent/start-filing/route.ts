import { NextRequest, NextResponse } from "next/server";

const AGENT_SERVICE_URL = process.env.AGENT_SERVICE_URL ?? "http://localhost:8000";

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const { filingId, filingType, userEmail, cdpUrl, liveUrl } = body;

    const res = await fetch(`${AGENT_SERVICE_URL}/api/start-filing`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        filing_id: filingId,
        filing_type: filingType,
        user_email: userEmail,
        cdp_url: cdpUrl || undefined,
        live_url: liveUrl || undefined,
      }),
    });

    if (!res.ok) {
      return NextResponse.json(
        { error: "Agent service error" },
        { status: res.status }
      );
    }

    const data = await res.json();
    return NextResponse.json(data);
  } catch {
    return NextResponse.json(
      { error: "Agent service unavailable" },
      { status: 503 }
    );
  }
}
