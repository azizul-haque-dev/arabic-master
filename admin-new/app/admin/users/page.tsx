import { Suspense } from "react";
import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { AdminAuthBoundary } from "@/components/features/auth/admin-auth-boundary";
import { UserManagementView } from "@/components/features/admin/user-management-view";
import { getAdminUsers } from "@/lib/admin/data";
import type { ManagedUserRole, ManagedUserStatus } from "@/lib/admin/types";

export const metadata: Metadata = {
  title: "User management | Arabic Master",
};

type SearchParams = Record<string, string | string[] | undefined>;

const roles: ManagedUserRole[] = ["USER", "CONTENT_MANAGER", "ADMIN"];
const statuses: ManagedUserStatus[] = ["ACTIVE", "SUSPENDED"];

function firstValue(value: string | string[] | undefined): string {
  return Array.isArray(value) ? value[0] ?? "" : value ?? "";
}

function UsersSkeleton() {
  return (
    <div aria-label="Loading users" className="space-y-5">
      <div className="h-24 animate-pulse rounded-2xl bg-skeleton" />
      <div className="h-24 animate-pulse rounded-2xl bg-skeleton" />
      <div className="h-96 animate-pulse rounded-2xl bg-skeleton" />
    </div>
  );
}

export default function AdminUsersPage({
  searchParams,
}: {
  searchParams: Promise<SearchParams>;
}) {
  return (
    <AdminAuthBoundary>
      <Suspense fallback={<UsersSkeleton />}>
        <UsersData searchParams={searchParams} />
      </Suspense>
    </AdminAuthBoundary>
  );
}

async function UsersData({ searchParams }: { searchParams: Promise<SearchParams> }) {
  const params = await searchParams;
  const search = firstValue(params.search).trim().slice(0, 100);
  const roleValue = firstValue(params.role);
  const statusValue = firstValue(params.status);
  const parsedPage = Number.parseInt(firstValue(params.page), 10);
  const page = Number.isFinite(parsedPage) && parsedPage > 0
    ? Math.min(parsedPage, 1_000_000)
    : 1;
  const role = roles.find((value) => value === roleValue);
  const status = statuses.find((value) => value === statusValue);

  const result = await getAdminUsers({
    page,
    limit: 20,
    search: search || undefined,
    role,
    status,
  });
  if (page > result.meta.totalPages) {
    const nextQuery = new URLSearchParams({ page: String(result.meta.totalPages) });
    if (search) nextQuery.set("search", search);
    if (role) nextQuery.set("role", role);
    if (status) nextQuery.set("status", status);
    redirect(`/admin/users?${nextQuery.toString()}`);
  }
  const error = firstValue(params.error);
  return (
    <UserManagementView
      result={result}
      filters={{ search, role: role ?? "", status: status ?? "" }}
      error={error === "not-found" ? "The requested user was not found." : undefined}
    />
  );
}
