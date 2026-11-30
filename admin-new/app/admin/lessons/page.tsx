import { Suspense } from "react";
import { AdminAuthBoundary } from "@/components/features/auth/admin-auth-boundary";
import { LessonListView } from "@/components/features/lessons/lesson-list-view";
import { getLessonsForAdmin, getSectionOptionsForAdmin } from "@/lib/lessons/data";
import Loading from "./loading";

export default function LessonsPage() {
  return (
    <AdminAuthBoundary>
      <Suspense fallback={<Loading />}>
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