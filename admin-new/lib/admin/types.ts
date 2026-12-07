import type { AdminRole } from "@/lib/auth/get-current-user";

export type ManagedUserRole = AdminRole | "USER";
export type ManagedUserStatus = "ACTIVE" | "SUSPENDED";

export interface AdminContentCounts {
  courses: number;
  sections: number;
  lessons: number;
  arabicEntities: number;
  words: number;
  sentences: number;
  conversations: number;
}

export interface AdminContentItem {
  id: string;
  key: string;
  title: string;
  type: string;
  status: string;
  updatedAt: string;
  href: string;
}

export interface AdminDashboardData {
  content: {
    total: number;
    inReview: number;
    byType: AdminContentCounts;
  };
  users: {
    total: number;
    active: number;
    suspended: number;
  };
  reviewQueue: AdminContentItem[];
  recentUpdates: AdminContentItem[];
}

export interface ManagedUser {
  id: string;
  fullName: string;
  email: string;
  role: ManagedUserRole;
  status: ManagedUserStatus;
  emailVerified: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface ManagedUserSession {
  id: string;
  deviceId: string;
  userAgent: string | null;
  ipAddress: string | null;
  isActive: boolean;
  isCurrent: boolean;
  createdAt: string;
  expiresAt: string;
  revokedAt: string | null;
}

export interface PaginatedManagedUsers {
  items: ManagedUser[];
  meta: {
    page: number;
    limit: number;
    total: number;
    totalPages: number;
  };
}
