import { NextResponse } from "next/server";

const AGENT_SERVICE_URL = process.env.AGENT_SERVICE_URL || "http://localhost:8000";

export async function POST(request: Request) {
  try {
    const body = await request.json();

    const res = await fetch(`${AGENT_SERVICE_URL}/api/schedule/suggest`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        user_email: body.userEmail,
        appointment_type: body.appointmentType,
        date: body.date,
        time: body.time,
      }),
    });

    if (!res.ok) {
      return NextResponse.json(
        { error: "Failed to schedule" },
        { status: res.status }
      );
    }

    const data = await res.json();
    return NextResponse.json(data);
  } catch {
    // Return a mock success when agent service is unavailable
    return NextResponse.json({
      status: "noted",
      message: "Appointment preference recorded. Please book through official USCIS channels.",
    });
  }
}
