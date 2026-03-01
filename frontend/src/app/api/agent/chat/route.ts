import { NextRequest, NextResponse } from "next/server";

const AGENT_SERVICE_URL = process.env.AGENT_SERVICE_URL ?? "http://localhost:8000";

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const { message, filingType, userEmail } = body;

    const res = await fetch(`${AGENT_SERVICE_URL}/api/chat`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ message, filing_type: filingType ?? "", user_email: userEmail || "anonymous@immifile.ai" }),
    });

    if (!res.ok) {
      return NextResponse.json(
        { error: "Agent service error", detail: await res.text() },
        { status: res.status }
      );
    }

    const data = await res.json();
    return NextResponse.json(data);
  } catch {
    return NextResponse.json(
      {
        response:
          "The agent service is not available. Please ensure the Python agent is running on port 8000. Run: cd agent && python main.py",
      },
      { status: 200 }
    );
  }
}
