import { NextRequest, NextResponse } from "next/server";

const AGENT_SERVICE_URL = process.env.AGENT_SERVICE_URL ?? "http://localhost:8000";

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ filingType: string }> }
) {
  try {
    const { filingType } = await params;
    const userEmail = request.nextUrl.searchParams.get("user_email");
    if (!userEmail) {
      return NextResponse.json(
        { error: "user_email query parameter is required" },
        { status: 400 }
      );
    }
    const res = await fetch(
      `${AGENT_SERVICE_URL}/api/filing-readiness/${encodeURIComponent(filingType)}?user_email=${encodeURIComponent(userEmail)}`
    );
    const data = await res.json();
    return NextResponse.json(data, { status: res.status });
  } catch {
    return NextResponse.json({ error: "Agent service unavailable" }, { status: 503 });
  }
}
