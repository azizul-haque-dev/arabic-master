import { Suspense } from "react";
import { AdminAuthBoundary } from "@/components/features/auth/admin-auth-boundary";
import { AdminDetailSkeleton } from "@/components/layout/admin-skeletons";
import { notFound } from "next/navigation";
import { SentenceDetailView } from "@/components/features/sentences/sentence-detail-view";
import { contentIdSchema } from "@/lib/content/validation";
import { getSentenceForAdmin } from "@/lib/sentences/data";
import { getArabicEntityForAdmin } from "@/lib/arabic-entities/data";

export default function SentenceDetailPage({
  params,
}: {
  params: Promise<{ sentenceId: string }>;
}) {
  return (
    <AdminAuthBoundary>
      <Suspense fallback={<AdminDetailSkeleton variant="sentence" />}>
        <SentenceDetailData params={params} />
      </Suspense>
    </AdminAuthBoundary>
  );
}

async function SentenceDetailData({
  params,
}: {
  params: Promise<{ sentenceId: string }>;
}) {
  const { sentenceId } = await params;
  const parsedId = contentIdSchema.safeParse(sentenceId);
  if (!parsedId.success) notFound();

  const detail = await getSentenceForAdmin(parsedId.data);
  if (!detail) notFound();
  const relatedEntity = await getArabicEntityForAdmin(detail.sentence.entityId);

  return (
    <SentenceDetailView
      initialSentence={detail.sentence}
      initialRelatedWord={detail.relatedWord}
      initialEntity={relatedEntity}
    />
  );
}
