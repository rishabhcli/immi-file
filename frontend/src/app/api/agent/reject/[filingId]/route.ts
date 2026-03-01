import { NextRequest, NextResponse } from "next/server";

const AGENT_SERVICE_URL = process.env.AGENT_SERVICE_URL ?? "http://localhost:8000";

export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ filingId: string }> }
) {
  try {
    const { filingId } = await params;
    const body = await request.json().catch(() => ({}));
    const res = await fetch(`${AGENT_SERVICE_URL}/api/reject/${filingId}`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ reason: body.reason ?? "" }),
    });
    const data = await res.json();
    return NextResponse.json(data, { status: res.status });
  } catch {
    return NextResponse.json({ error: "Agent service unavailable" }, { status: 503 });
  }
}
