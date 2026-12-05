import { Suspense } from "react";
import { AdminAuthBoundary } from "@/components/features/auth/admin-auth-boundary";
import { AdminDetailSkeleton } from "@/components/layout/admin-skeletons";
import { notFound } from "next/navigation";
import { CourseDetailView } from "@/components/features/courses/course-detail-view";
import { contentIdSchema } from "@/lib/content/validation";
import { getCourseForAdmin } from "@/lib/courses/data";

export default function CourseDetailPage({
  params,
}: {
  params: Promise<{ courseId: string }>;
}) {
  return (
    <AdminAuthBoundary>
      <Suspense fallback={<AdminDetailSkeleton variant="course" />}>
        <CourseDetailData params={params} />
      </Suspense>
    </AdminAuthBoundary>
  );
}

async function CourseDetailData({
  params,
}: {
  params: Promise<{ courseId: string }>;
}) {
  const { courseId } = await params;
  const parsedId = contentIdSchema.safeParse(courseId);
  if (!parsedId.success) notFound();

  const course = await getCourseForAdmin(parsedId.data);
  if (!course) {
    notFound();
  }

  return <CourseDetailView initialCourse={course} />;
}