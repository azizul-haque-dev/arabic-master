import { Suspense } from "react";
import type { Metadata } from "next";
import { AdminAuthBoundary } from "@/components/features/auth/admin-auth-boundary";
import { AdminDashboardView } from "@/components/features/admin/dashboard-view";
import { getAdminDashboard } from "@/lib/admin/data";

export const metadata: Metadata = {
  title: "Admin dashboard | Arabic Master",
};

function DashboardSkeleton() {
  return (
    <div aria-label="Loading dashboard" className="space-y-6">
      <div className="h-48 animate-pulse rounded-3xl bg-skeleton" />
      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        {Array.from({ length: 4 }, (_, index) => (
          <div key={index} className="h-32 animate-pulse rounded-2xl bg-skeleton" />
        ))}
      </div>
      <div className="grid gap-5 xl:grid-cols-2">
        <div className="h-80 animate-pulse rounded-2xl bg-skeleton" />
        <div className="h-80 animate-pulse rounded-2xl bg-skeleton" />
      </div>
    </div>
  );
}

export default function AdminDashboardPage() {
  return (
    <AdminAuthBoundary>
      <Suspense fallback={<DashboardSkeleton />}>
        <DashboardData />
      </Suspense>
    </AdminAuthBoundary>
  );
}

async function DashboardData() {
  const { data, role } = await getAdminDashboard();
  return <AdminDashboardView data={data} role={role} />;
}
