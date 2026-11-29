import { clearSessionResponse } from "@/lib/auth/clear-session-response";

export async function POST() {
  return clearSessionResponse();
}
