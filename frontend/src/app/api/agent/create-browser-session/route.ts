import { NextRequest, NextResponse } from "next/server";

const BROWSER_USE_API_KEY = process.env.BROWSER_USE_API_KEY ?? "";
const BROWSER_USE_API_URL = "https://api.browser-use.com/api/v2";

function parseCdpFromLiveUrl(liveUrl: string | null): string | null {
  if (!liveUrl) return null;
  try {
    const parsed = new URL(liveUrl);
    const encodedWss = parsed.searchParams.get("wss");
    if (!encodedWss) return null;
    return decodeURIComponent(encodedWss);
  } catch {
    return null;
  }
}

export async function POST(req: NextRequest) {
  if (!BROWSER_USE_API_KEY) {
    return NextResponse.json(
      { error: "BROWSER_USE_API_KEY not configured" },
      { status: 500 }
    );
  }

  try {
    const body = await req.json().catch(() => ({}));
    const startUrl = body.startUrl || "https://www.uscis.gov";

    // Prefer /sessions because it supports startUrl directly.
    const sessionRes = await fetch(`${BROWSER_USE_API_URL}/sessions`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "X-Browser-Use-API-Key": BROWSER_USE_API_KEY,
      },
      body: JSON.stringify({
        startUrl,
        keepAlive: true,
        timeout: 15, // minutes
      }),
    });

    if (sessionRes.ok) {
      const session = await sessionRes.json();
      const liveUrl = session.liveUrl ?? session.live_url ?? null;
      const cdpUrl =
        session.connectUrl ??
        session.connect_url ??
        parseCdpFromLiveUrl(liveUrl);

      return NextResponse.json({
        liveUrl,
        cdpUrl: cdpUrl ?? null,
        sessionId: session.id ?? null,
      });
    }

    const sessionErr = await sessionRes.text().catch(() => "Unknown error");
    console.warn("[create-browser-session] /sessions failed, retrying /browsers:", sessionRes.status, sessionErr);

    // Fallback for tenants/environments where /sessions is unavailable.
    const browserRes = await fetch(`${BROWSER_USE_API_URL}/browsers`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "X-Browser-Use-API-Key": BROWSER_USE_API_KEY,
      },
      body: JSON.stringify({
        timeout: 15,
      }),
    });

    if (!browserRes.ok) {
      const browserErr = await browserRes.text().catch(() => "Unknown error");
      console.error("[create-browser-session] Browser Use API error:", browserRes.status, browserErr);
      return NextResponse.json(
        { error: `Browser Use API error: ${browserRes.status}` },
        { status: browserRes.status }
      );
    }

    const data = await browserRes.json();
    return NextResponse.json({
      liveUrl: data.liveUrl ?? data.live_url ?? null,
      cdpUrl: data.cdpUrl ?? data.cdp_url ?? parseCdpFromLiveUrl(data.liveUrl ?? data.live_url ?? null),
      sessionId: data.id ?? null,
    });
  } catch (err) {
    console.error("[create-browser-session] Failed to create browser session:", err);
    return NextResponse.json(
      { error: "Failed to create browser session" },
      { status: 503 }
    );
  }
}
