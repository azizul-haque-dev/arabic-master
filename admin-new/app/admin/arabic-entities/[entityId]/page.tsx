import { Suspense } from "react";
import { AdminAuthBoundary } from "@/components/features/auth/admin-auth-boundary";
import { notFound } from "next/navigation";
import { EntityDetailView } from "@/components/features/arabic-entities/entity-detail-view";
import { contentIdSchema } from "@/lib/content/validation";
import { getArabicEntityForAdmin } from "@/lib/arabic-entities/data";
import Loading from "./loading";

interface PageProps {
  params: Promise<{ entityId: string }>;
}

export default function ArabicEntityDetailPage({ params }: PageProps) {
  return (
    <AdminAuthBoundary>
      <Suspense fallback={<Loading />}>
        <EntityDetailData params={params} />
      </Suspense>
    </AdminAuthBoundary>
  );
}

async function EntityDetailData({ params }: PageProps) {
  const { entityId } = await params;
  const parsedId = contentIdSchema.safeParse(entityId);
  if (!parsedId.success) notFound();

  const entity = await getArabicEntityForAdmin(parsedId.data);
  if (!entity) notFound();

  return <EntityDetailView initialEntity={entity} />;
}
