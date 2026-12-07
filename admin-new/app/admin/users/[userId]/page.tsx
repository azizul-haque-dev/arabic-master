import { Suspense } from "react";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { AdminAuthBoundary } from "@/components/features/auth/admin-auth-boundary";
import { ManagedUserDetailView } from "@/components/features/admin/user-management-view";
import { getAdminUserDetails } from "@/lib/admin/data";
import { contentIdSchema } from "@/lib/content/validation";

export const metadata: Metadata = {
  title: "Manage user | Arabic Master",
};

type SearchParams = Record<string, string | string[] | undefined>;

function firstValue(value: string | string[] | undefined): string | undefined {
  return Array.isArray(value) ? value[0] : value;
}

function UserDetailSkeleton() {
  return (
    <div aria-label="Loading user details" className="space-y-5">
      <div className="h-24 animate-pulse rounded-2xl bg-skeleton" />
      <div className="grid gap-5 lg:grid-cols-2">
        <div className="h-96 animate-pulse rounded-2xl bg-skeleton" />
        <div className="h-96 animate-pulse rounded-2xl bg-skeleton" />
      </div>
    </div>
  );
}

export default function AdminUserDetailPage({
  params,
  searchParams,
}: {
  params: Promise<{ userId: string }>;
  searchParams: Promise<SearchParams>;
}) {
  return (
    <AdminAuthBoundary>
      <Suspense fallback={<UserDetailSkeleton />}>
        <UserDetailData params={params} searchParams={searchParams} />
      </Suspense>
    </AdminAuthBoundary>
  );
}

async function UserDetailData({
  params,
  searchParams,
}: {
  params: Promise<{ userId: string }>;
  searchParams: Promise<SearchParams>;
}) {
  const [{ userId }, query] = await Promise.all([params, searchParams]);
  const parsed = contentIdSchema.safeParse(userId);
  if (!parsed.success || parsed.data.length > 100) notFound();

  const { user, sessions, currentUserId, currentTime } =
    await getAdminUserDetails(parsed.data);
  return (
    <ManagedUserDetailView
      user={user}
      sessions={sessions}
      currentUserId={currentUserId}
      currentTime={currentTime}
      saved={firstValue(query.saved)}
      error={firstValue(query.error)}
    />
  );
}
