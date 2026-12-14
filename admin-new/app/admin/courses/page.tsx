import { Suspense } from "react";
import { AdminListSkeleton } from "@/components/layout/admin-skeletons";
import { CourseListView } from "@/components/features/courses/course-list-view";
import { getCoursesForAdmin } from "@/lib/courses/data";

export default function CoursesPage() {
  return (
    <Suspense fallback={<AdminListSkeleton variant="courses" />}>
      <CourseListData />
    </Suspense>
  );
}

async function CourseListData() {
  const result = await getCoursesForAdmin({
    page: 1,
    limit: 20,
  });

  return (
    <CourseListView
      initialCourses={result.items}
      initialMeta={result.meta}
    />
  );
}