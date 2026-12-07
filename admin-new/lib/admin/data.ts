import "server-only";

import { redirect } from "next/navigation";
import { requireContentAdmin, readBackend } from "@/lib/content/server";
import type {
  AdminContentItem,
  AdminDashboardData,
  ManagedUser,
  ManagedUserRole,
  ManagedUserSession,
  ManagedUserStatus,
  PaginatedManagedUsers,
} from "./types";

type RecordValue = Record<string, unknown>;

function isRecord(value: unknown): value is RecordValue {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function readRecord(value: unknown, name: string): RecordValue {
  if (!isRecord(value)) {
    throw new Error(`The service returned invalid ${name} data.`);
  }
  return value;
}

function readNumber(value: unknown, name: string): number {
  if (typeof value !== "number" || !Number.isFinite(value) || value < 0) {
    throw new Error(`The service returned invalid ${name} data.`);
  }
  return value;
}

function readString(value: unknown, name: string): string {
  if (typeof value !== "string") {
    throw new Error(`The service returned invalid ${name} data.`);
  }
  return value;
}

function isManagedUserRole(value: unknown): value is ManagedUserRole {
  return value === "USER" || value === "CONTENT_MANAGER" || value === "ADMIN";
}

function isManagedUserStatus(value: unknown): value is ManagedUserStatus {
  return value === "ACTIVE" || value === "SUSPENDED";
}

function parseContentItem(value: unknown): AdminContentItem {
  const item = readRecord(value, "dashboard content item");
  return {
    id: readString(item.id, "dashboard content item"),
    key: readString(item.key, "dashboard content item"),
    title: readString(item.title, "dashboard content item"),
    type: readString(item.type, "dashboard content item"),
    status: readString(item.status, "dashboard content item"),
    updatedAt: readString(item.updatedAt, "dashboard content item"),
    href: readString(item.href, "dashboard content item"),
  };
}

function parseDashboard(value: unknown): AdminDashboardData {
  const data = readRecord(value, "dashboard");
  const content = readRecord(data.content, "dashboard content");
  const byType = readRecord(content.byType, "dashboard content totals");
  const users = readRecord(data.users, "dashboard users");
  if (!Array.isArray(data.reviewQueue) || !Array.isArray(data.recentUpdates)) {
    throw new Error("The service returned invalid dashboard lists.");
  }
  return {
    content: {
      total: readNumber(content.total, "dashboard content total"),
      inReview: readNumber(content.inReview, "dashboard review count"),
      byType: {
        courses: readNumber(byType.courses, "course total"),
        sections: readNumber(byType.sections, "section total"),
        lessons: readNumber(byType.lessons, "lesson total"),
        arabicEntities: readNumber(byType.arabicEntities, "Arabic entity total"),
        words: readNumber(byType.words, "word total"),
        sentences: readNumber(byType.sentences, "sentence total"),
        conversations: readNumber(byType.conversations, "conversation total"),
      },
    },
    users: {
      total: readNumber(users.total, "user total"),
      active: readNumber(users.active, "active user total"),
      suspended: readNumber(users.suspended, "suspended user total"),
    },
    reviewQueue: data.reviewQueue.map(parseContentItem),
    recentUpdates: data.recentUpdates.map(parseContentItem),
  };
}

function parseUser(value: unknown): ManagedUser {
  const user = readRecord(value, "user");
  if (!isManagedUserRole(user.role)) {
    throw new Error("The service returned an invalid user role.");
  }
  if (!isManagedUserStatus(user.status)) {
    throw new Error("The service returned an invalid user status.");
  }
  if (typeof user.emailVerified !== "boolean") {
    throw new Error("The service returned invalid user verification data.");
  }
  return {
    id: readString(user.id, "user"),
    fullName: readString(user.fullName, "user"),
    email: readString(user.email, "user"),
    role: user.role,
    status: user.status,
    emailVerified: user.emailVerified,
    createdAt: readString(user.createdAt, "user"),
    updatedAt: readString(user.updatedAt, "user"),
  };
}

function parseSession(value: unknown): ManagedUserSession {
  const session = readRecord(value, "user session");
  if (
    typeof session.isActive !== "boolean" ||
    typeof session.isCurrent !== "boolean" ||
    (session.userAgent !== null && typeof session.userAgent !== "string") ||
    (session.ipAddress !== null && typeof session.ipAddress !== "string") ||
    (session.revokedAt !== null && typeof session.revokedAt !== "string")
  ) {
    throw new Error("The service returned invalid user session data.");
  }
  return {
    id: readString(session.id, "user session"),
    deviceId: readString(session.deviceId, "user session"),
    userAgent: session.userAgent,
    ipAddress: session.ipAddress,
    isActive: session.isActive,
    isCurrent: session.isCurrent,
    createdAt: readString(session.createdAt, "user session"),
    expiresAt: readString(session.expiresAt, "user session"),
    revokedAt: session.revokedAt,
  };
}

async function authorizeAdminRoute() {
  const authorization = await requireContentAdmin();
  if (!authorization.success) {
    if (authorization.code === "UNAUTHORIZED") redirect("/login");
    if (authorization.code === "FORBIDDEN") redirect("/403");
    throw new Error(authorization.error);
  }
  return authorization.data;
}

export async function getAdminDashboard(): Promise<{
  data: AdminDashboardData;
  role: "ADMIN" | "CONTENT_MANAGER";
}> {
  const admin = await authorizeAdminRoute();
  const response = await readBackend("/admin/dashboard");
  if (!response.ok) {
    if (response.status === 401) redirect("/login");
    if (response.status === 403) redirect("/403");
    throw new Error("Unable to load the admin dashboard. Please try again.");
  }
  return { data: parseDashboard(response.data), role: admin.role };
}

export async function getAdminUsers(input: {
  page: number;
  limit: number;
  search?: string;
  role?: ManagedUserRole;
  status?: ManagedUserStatus;
}): Promise<PaginatedManagedUsers> {
  const admin = await authorizeAdminRoute();
  if (admin.role !== "ADMIN") redirect("/403");

  const query = new URLSearchParams({
    page: String(input.page),
    limit: String(input.limit),
  });
  if (input.search) query.set("search", input.search);
  if (input.role) query.set("role", input.role);
  if (input.status) query.set("status", input.status);

  const response = await readBackend(`/admin/users?${query.toString()}`);
  if (!response.ok) {
    if (response.status === 401) redirect("/login");
    if (response.status === 403) redirect("/403");
    throw new Error("Unable to load users. Please try again.");
  }
  const data = readRecord(response.data, "user list");
  const meta = readRecord(data.meta, "user list metadata");
  if (!Array.isArray(data.items)) {
    throw new Error("The service returned invalid user list data.");
  }
  return {
    items: data.items.map(parseUser),
    meta: {
      page: readNumber(meta.page, "user list page"),
      limit: readNumber(meta.limit, "user list limit"),
      total: readNumber(meta.total, "user list total"),
      totalPages: readNumber(meta.totalPages, "user list page count"),
    },
  };
}

export async function getAdminUserDetails(userId: string): Promise<{
  user: ManagedUser;
  sessions: ManagedUserSession[];
  currentUserId: string;
  currentTime: number;
}> {
  const admin = await authorizeAdminRoute();
  if (admin.role !== "ADMIN") redirect("/403");
  const encodedId = encodeURIComponent(userId);
  const [userResponse, sessionsResponse] = await Promise.all([
    readBackend(`/admin/users/${encodedId}`),
    readBackend(`/admin/users/${encodedId}/sessions`),
  ]);
  if (!userResponse.ok) {
    if (userResponse.status === 401) redirect("/login");
    if (userResponse.status === 403) redirect("/403");
    if (userResponse.status === 404) redirect("/admin/users?error=not-found");
    throw new Error("Unable to load user details. Please try again.");
  }
  if (!sessionsResponse.ok) {
    if (sessionsResponse.status === 401) redirect("/login");
    if (sessionsResponse.status === 403) redirect("/403");
    if (sessionsResponse.status === 404) redirect("/admin/users?error=not-found");
    throw new Error("Unable to load user details. Please try again.");
  }
  if (!Array.isArray(sessionsResponse.data)) {
    throw new Error("The service returned invalid user session data.");
  }
  return {
    user: parseUser(userResponse.data),
    sessions: sessionsResponse.data.map(parseSession),
    currentUserId: admin.id,
    currentTime: Date.now(),
  };
}
