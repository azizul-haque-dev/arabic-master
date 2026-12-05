import { Suspense } from "react";
import { AdminListSkeleton } from "@/components/layout/admin-skeletons";

export default function AdminLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <Suspense fallback={<AdminListSkeleton variant="words" />}>
      {children}
    </Suspense>
  );
}
