import { Suspense } from "react";
import { AdminAuthBoundary } from "@/components/features/auth/admin-auth-boundary";
import { AdminListSkeleton } from "@/components/layout/admin-skeletons";
import { LessonListView } from "@/components/features/lessons/lesson-list-view";
import { getLessonsForAdmin, getSectionOptionsForAdmin } from "@/lib/lessons/data";

export default function LessonsPage() {
  return (
    <AdminAuthBoundary>
      <Suspense fallback={<AdminListSkeleton variant="lessons" />}>
        <LessonListData />
      </Suspense>
    </AdminAuthBoundary>
  );
}

async function LessonListData() {
  const [lessonsResult, sectionOptions] = await Promise.all([
    getLessonsForAdmin({
      page: 1,
      limit: 20,
    }),
    getSectionOptionsForAdmin(),
  ]);

  return (
    <LessonListView
      initialLessons={lessonsResult.items}
      initialMeta={lessonsResult.meta}
      sectionOptions={sectionOptions}
    />
  );
}