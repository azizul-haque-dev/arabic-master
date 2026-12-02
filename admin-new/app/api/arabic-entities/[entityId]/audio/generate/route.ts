import { NextRequest, NextResponse } from "next/server";
import { requireContentAdmin } from "@/lib/content/server";
import { contentIdSchema } from "@/lib/content/validation";
import { serverApiFetch } from "@/lib/auth/server-api";
import { DEFAULT_VARIANT, VARIANT_REGEX } from "@/lib/audio/constants";

interface RouteContext {
  params: Promise<{ entityId: string }>;
}

export async function POST(request: NextRequest, context: RouteContext) {
  const auth = await requireContentAdmin();
  if (!auth.success) {
    return NextResponse.json(
      { success: false, message: auth.error },
      { status: auth.code === "UNAUTHORIZED" ? 401 : 403 }
    );
  }

  const { entityId } = await context.params;
  if (!contentIdSchema.safeParse(entityId).success) {
    return NextResponse.json(
      { success: false, message: "Invalid entity ID parameter." },
      { status: 400 }
    );
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json(
      { success: false, message: "Malformed JSON payload." },
      { status: 400 }
    );
  }

  if (!body || typeof body !== "object" || Array.isArray(body)) {
    return NextResponse.json(
      { success: false, message: "Invalid generation payload." },
      { status: 400 }
    );
  }

  const raw = body as Record<string, unknown>;
  const keys = Object.keys(raw);
  if (keys.some((key) => key !== "variant" && key !== "regenerate")) {
    return NextResponse.json(
      { success: false, message: "Invalid generation parameters." },
      { status: 400 }
    );
  }

  const variant =
    typeof raw.variant === "string" && raw.variant.trim()
      ? raw.variant.trim().toUpperCase()
      : DEFAULT_VARIANT;
  if (!VARIANT_REGEX.test(variant)) {
    return NextResponse.json(
      { success: false, message: "Invalid audio variant." },
      { status: 400 }
    );
  }
  if (raw.regenerate !== undefined && typeof raw.regenerate !== "boolean") {
    return NextResponse.json(
      { success: false, message: "Invalid regenerate flag." },
      { status: 400 }
    );
  }

  try {
    const backendRes = await serverApiFetch(
      `/arabic-entities/${encodeURIComponent(entityId)}/audio/generate`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          variant,
          regenerate: raw.regenerate === true,
        }),
        timeoutMs: 35_000,
      }
    );
    const responseBody = await backendRes.json().catch(() => null);
    return NextResponse.json(
      responseBody ?? { success: backendRes.ok },
      { status: backendRes.status }
    );
  } catch {
    return NextResponse.json(
      { success: false, message: "Unable to reach backend audio generation service." },
      { status: 503 }
    );
  }
}
