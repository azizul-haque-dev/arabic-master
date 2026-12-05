import { Suspense } from "react";
import { AdminAuthBoundary } from "@/components/features/auth/admin-auth-boundary";
import { AdminDetailSkeleton } from "@/components/layout/admin-skeletons";
import { notFound } from "next/navigation";
import { LessonDetailView } from "@/components/features/lessons/lesson-detail-view";
import { contentIdSchema } from "@/lib/content/validation";
import { getLessonForAdmin, getSectionOptionsForAdmin } from "@/lib/lessons/data";

export default function LessonDetailPage({
  params,
}: {
  params: Promise<{ lessonId: string }>;
}) {
  return (
    <AdminAuthBoundary>
      <Suspense fallback={<AdminDetailSkeleton variant="lesson" />}>
        <LessonDetailData params={params} />
      </Suspense>
    </AdminAuthBoundary>
  );
}

async function LessonDetailData({
  params,
}: {
  params: Promise<{ lessonId: string }>;
}) {
  const { lessonId } = await params;
  const parsedId = contentIdSchema.safeParse(lessonId);
  if (!parsedId.success) notFound();

  const [lesson, sectionOptions] = await Promise.all([
    getLessonForAdmin(parsedId.data),
    getSectionOptionsForAdmin(),
  ]);

  if (!lesson) {
    notFound();
  }

  return (
    <LessonDetailView
      initialLesson={lesson}
      sectionOptions={sectionOptions}
    />
  );
}