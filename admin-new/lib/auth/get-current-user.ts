import { redirect } from "next/navigation";
import { serverApiFetch } from "./server-api";

export type AdminRole = "ADMIN" | "CONTENT_MANAGER";

export interface CurrentAdminUser {
  userId: string;
  role: AdminRole;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

export async function getCurrentUser(): Promise<CurrentAdminUser | null> {
  let response: Response;
  try {
    response = await serverApiFetch("/auth/me", { method: "GET" }, false);
  } catch (error) {
    console.error("[Auth] Unable to verify the admin session:", error);
    return null;
  }

  if (response.status === 403) redirect("/403");
  if (!response.ok) {
    console.warn(
      `[Auth] Admin session verification failed with HTTP ${response.status}`,
    );
    return null;
  }

  let body: unknown;
  try {
    body = await response.json();
  } catch (error) {
    console.error("[Auth] Unable to read the admin session response:", error);
    return null;
  }
  const data = isRecord(body) && "data" in body ? body.data : body;
  const user = isRecord(data) && "user" in data ? data.user : data;
  if (
    !isRecord(user) ||
    typeof user.id !== "string" ||
    (user.role !== "ADMIN" && user.role !== "CONTENT_MANAGER")
  ) {
    redirect("/403");
  }

  return { userId: user.id, role: user.role };
}