import { clearAuthSession } from "./session";
import { NextResponse } from "next/server";

export async function clearSessionResponse(
  clearSession: () => Promise<void> = clearAuthSession,
): Promise<NextResponse> {
  await clearSession();
  return new NextResponse(null, {
    status: 204,
    headers: { "Cache-Control": "no-store" },
  });
}
