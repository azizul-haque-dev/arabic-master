"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { callBackend, requireContentAdmin } from "@/lib/content/server";

const USER_ROLES = ["USER", "CONTENT_MANAGER", "ADMIN"] as const;
const USER_STATUSES = ["ACTIVE", "SUSPENDED"] as const;
type ActionKind = "status" | "role" | "session";

function isUserRole(value: string): value is (typeof USER_ROLES)[number] {
  return USER_ROLES.some((role) => role === value);
}

function isUserStatus(value: string): value is (typeof USER_STATUSES)[number] {
  return USER_STATUSES.some((status) => status === value);
}

function formString(formData: FormData, field: string, maxLength = 100): string | null {
  const value = formData.get(field);
  if (typeof value !== "string" || value.trim().length === 0 || value.length > maxLength) {
    return null;
  }
  return value.trim();
}

function userPath(userId: string, result: "saved" | "error", kind: ActionKind | string) {
  return `/admin/users/${encodeURIComponent(userId)}?${result}=${encodeURIComponent(kind)}`;
}

async function requireAdministrator() {
  const authorization = await requireContentAdmin();
  if (!authorization.success) {
    if (authorization.code === "UNAUTHORIZED") redirect("/login");
    if (authorization.code === "FORBIDDEN") redirect("/403");
    throw new Error(authorization.error);
  }
  if (authorization.data.role !== "ADMIN") redirect("/403");
  return authorization.data;
}

function errorKind(code: string): string {
  if (code === "CONFLICT") return "conflict";
  if (code === "NOT_FOUND") return "not-found";
  if (code === "FORBIDDEN") return "forbidden";
  if (code === "UNAUTHORIZED") return "unauthorized";
  return "request";
}

async function updateUser(
  formData: FormData,
  kind: "status" | "role",
  allowedValues: readonly string[],
) {
  const admin = await requireAdministrator();
  const userId = formString(formData, "userId");
  const value = formString(formData, kind, 30);
  if (!userId || !value || !allowedValues.includes(value) || admin.id === userId) {
    redirect(userId ? userPath(userId, "error", "validation") : "/admin/users?error=validation");
  }

  const result = await callBackend(`/admin/users/${encodeURIComponent(userId)}/${kind}`, {
    method: "PATCH",
    body: JSON.stringify({ [kind]: value }),
  });
  if (!result.success) redirect(userPath(userId, "error", errorKind(result.code)));

  revalidatePath("/admin");
  revalidatePath("/admin/users");
  revalidatePath(`/admin/users/${encodeURIComponent(userId)}`);
  redirect(userPath(userId, "saved", kind));
}

export async function updateAdminUserStatusAction(formData: FormData) {
  const userId = formString(formData, "userId");
  const value = formString(formData, "status", 30);
  if (!userId || !value || !isUserStatus(value)) {
    redirect(userId ? userPath(userId, "error", "validation") : "/admin/users?error=validation");
  }
  const normalized = new FormData();
  normalized.set("userId", userId);
  normalized.set("status", value);
  await updateUser(normalized, "status", USER_STATUSES);
}

export async function updateAdminUserRoleAction(formData: FormData) {
  const userId = formString(formData, "userId");
  const value = formString(formData, "role", 30);
  if (!userId || !value || !isUserRole(value)) {
    redirect(userId ? userPath(userId, "error", "validation") : "/admin/users?error=validation");
  }
  const normalized = new FormData();
  normalized.set("userId", userId);
  normalized.set("role", value);
  await updateUser(normalized, "role", USER_ROLES);
}

export async function revokeAdminUserSessionAction(formData: FormData) {
  await requireAdministrator();
  const userId = formString(formData, "userId");
  const sessionId = formString(formData, "sessionId");
  if (!userId || !sessionId) {
    redirect(userId ? userPath(userId, "error", "validation") : "/admin/users?error=validation");
  }

  const result = await callBackend(
    `/admin/users/${encodeURIComponent(userId)}/sessions/${encodeURIComponent(sessionId)}`,
    { method: "DELETE" },
  );
  if (!result.success) redirect(userPath(userId, "error", errorKind(result.code)));

  revalidatePath("/admin");
  revalidatePath(`/admin/users/${encodeURIComponent(userId)}`);
  redirect(userPath(userId, "saved", "session"));
}
