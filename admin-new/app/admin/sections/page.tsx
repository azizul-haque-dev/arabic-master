import { Suspense } from "react";
import { AdminAuthBoundary } from "@/components/features/auth/admin-auth-boundary";
import { AdminListSkeleton } from "@/components/layout/admin-skeletons";
import { SectionListView } from "@/components/features/sections/section-list-view";
import { getSectionsForAdmin, getCourseOptionsForAdmin } from "@/lib/sections/data";

export default function SectionsPage() {
  return (
    <AdminAuthBoundary>
      <Suspense fallback={<AdminListSkeleton variant="sections" />}>
        <SectionListData />
      </Suspense>
    </AdminAuthBoundary>
  );
}

async function SectionListData() {
  const [sectionsResult, courseOptions] = await Promise.all([
    getSectionsForAdmin({
      page: 1,
      limit: 20,
    }),
    getCourseOptionsForAdmin(),
  ]);

  return (
    <SectionListView
      initialSections={sectionsResult.items}
      initialMeta={sectionsResult.meta}
      courseOptions={courseOptions}
    />
  );
}