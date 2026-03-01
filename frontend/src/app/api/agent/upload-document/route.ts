import { NextRequest, NextResponse } from "next/server";

const AGENT_SERVICE_URL = process.env.AGENT_SERVICE_URL ?? "http://localhost:8000";
const OPENAI_API_KEY = process.env.OPENAI_API_KEY ?? "";

const EXTRACTION_PROMPT = `You are a document data extractor for immigration forms. Extract all relevant personal information from this document.

Return ONLY a JSON object with these keys (omit any that are not found):
{
  "full_name": "full legal name",
  "date_of_birth": "YYYY-MM-DD format",
  "nationality": "country of citizenship",
  "country_of_birth": "country of birth",
  "address": "full current address",
  "phone": "phone number digits only",
  "email": "email address",
  "a_number": "alien registration number (digits only)",
  "visa_type": "e.g. H-1B, F-1",
  "last_entry_date": "YYYY-MM-DD format",
  "i94_number": "I-94 admission number",
  "employer_name": "employer/company name",
  "job_title": "job title/position",
  "start_date": "YYYY-MM-DD format",
  "marital_status": "single/married/divorced/widowed",
  "spouse_name": "spouse full name",
  "passport_number": "passport number",
  "passport_expiry": "YYYY-MM-DD format"
}

Return ONLY the JSON object, no markdown fences, no explanation.`;

async function extractWithOpenAI(fileBuffer: Buffer, mimeType: string, fileName: string): Promise<Record<string, string>> {
  if (!OPENAI_API_KEY) return {};

  const isImage = mimeType.startsWith("image/");
  const isPdf = mimeType === "application/pdf";

  // For images, use vision API
  if (isImage) {
    const base64 = fileBuffer.toString("base64");
    const dataUrl = `data:${mimeType};base64,${base64}`;

    const res = await fetch("https://api.openai.com/v1/chat/completions", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${OPENAI_API_KEY}`,
      },
      body: JSON.stringify({
        model: "gpt-4o",
        messages: [
          {
            role: "user",
            content: [
              { type: "text", text: EXTRACTION_PROMPT },
              { type: "image_url", image_url: { url: dataUrl, detail: "high" } },
            ],
          },
        ],
        max_tokens: 1000,
        temperature: 0,
      }),
    });

    if (!res.ok) return {};
    const data = await res.json();
    const text = data.choices?.[0]?.message?.content ?? "";
    return parseExtracted(text);
  }

  // For PDFs, use file API with assistants or fall back to text description
  if (isPdf) {
    // Use GPT-4o with the file content as base64 PDF
    // GPT-4o supports PDF input via the file content type
    const base64 = fileBuffer.toString("base64");

    const res = await fetch("https://api.openai.com/v1/chat/completions", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${OPENAI_API_KEY}`,
      },
      body: JSON.stringify({
        model: "gpt-4o",
        messages: [
          {
            role: "user",
            content: [
              { type: "text", text: EXTRACTION_PROMPT },
              {
                type: "file",
                file: {
                  filename: fileName,
                  file_data: `data:application/pdf;base64,${base64}`,
                },
              },
            ],
          },
        ],
        max_tokens: 1000,
        temperature: 0,
      }),
    });

    if (!res.ok) {
      // Fallback: try sending PDF as image (first page render not possible server-side)
      // Instead, send filename context with a text-only prompt
      const textRes = await fetch("https://api.openai.com/v1/chat/completions", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${OPENAI_API_KEY}`,
        },
        body: JSON.stringify({
          model: "gpt-4o",
          messages: [
            {
              role: "user",
              content: `${EXTRACTION_PROMPT}\n\nThe document is a ${fileName} (PDF file). Based on the document type "${fileName}", extract any information you can infer. If you cannot extract specific values from the filename alone, return an empty JSON object {}.`,
            },
          ],
          max_tokens: 1000,
          temperature: 0,
        }),
      });
      if (!textRes.ok) return {};
      const textData = await textRes.json();
      const text = textData.choices?.[0]?.message?.content ?? "";
      return parseExtracted(text);
    }

    const data = await res.json();
    const text = data.choices?.[0]?.message?.content ?? "";
    return parseExtracted(text);
  }

  return {};
}

function parseExtracted(text: string): Record<string, string> {
  try {
    // Strip markdown code fences if present
    const cleaned = text.replace(/```json\s*/g, "").replace(/```\s*/g, "").trim();
    const parsed = JSON.parse(cleaned);
    const result: Record<string, string> = {};
    for (const [key, value] of Object.entries(parsed)) {
      if (typeof value === "string" && value.trim()) {
        result[key] = value.trim();
      }
    }
    return result;
  } catch {
    return {};
  }
}

export async function POST(request: NextRequest) {
  try {
    const formData = await request.formData();

    // Try the backend agent service first
    try {
      const res = await fetch(`${AGENT_SERVICE_URL}/api/upload-document`, {
        method: "POST",
        body: formData,
      });
      if (res.ok) {
        const data = await res.json();
        return NextResponse.json(data, { status: res.status });
      }
    } catch {
      // Agent service unavailable, fall through to OpenAI extraction
    }

    // Fallback: extract directly using OpenAI
    const file = formData.get("file") as File | null;
    if (!file) {
      return NextResponse.json({ error: "No file provided" }, { status: 400 });
    }

    const buffer = Buffer.from(await file.arrayBuffer());
    const extracted = await extractWithOpenAI(buffer, file.type, file.name);

    return NextResponse.json({
      status: "processed",
      doc_id: `local_${Date.now()}`,
      extracted: Object.keys(extracted).length > 0 ? extracted : "",
      stored_in_memory: false,
    });
  } catch (err) {
    console.error("Upload document error:", err);
    return NextResponse.json({ error: "Failed to process document" }, { status: 500 });
  }
}
