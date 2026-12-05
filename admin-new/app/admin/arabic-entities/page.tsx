import { Suspense } from "react";
import { AdminAuthBoundary } from "@/components/features/auth/admin-auth-boundary";
import { AdminListSkeleton } from "@/components/layout/admin-skeletons";
import { EntityListView } from "@/components/features/arabic-entities/entity-list-view";
import { getArabicEntitiesForAdmin } from "@/lib/arabic-entities/data";
import { arabicEntityListQuerySchema, queryFromUnknown } from "@/lib/content/validation";

interface PageProps {
  searchParams?: Promise<Record<string, string | string[] | undefined>>;
}

export default function ArabicEntitiesPage({ searchParams }: PageProps) {
  return (
    <AdminAuthBoundary>
      <Suspense fallback={<AdminListSkeleton variant="arabic-entities" />}>
        <EntityListData searchParams={searchParams} />
      </Suspense>
    </AdminAuthBoundary>
  );
}

async function EntityListData({ searchParams }: PageProps) {
  const resolvedParams = searchParams ? await searchParams : {};
  const parsed = arabicEntityListQuerySchema.safeParse(
    queryFromUnknown({ ...resolvedParams, limit: 50 }),
  );

  const query = parsed.success
    ? parsed.data
    : { page: 1, limit: 50 };

  const result = await getArabicEntitiesForAdmin(query);

  return (
    <EntityListView
      initialEntities={result.items}
      initialMeta={result.meta}
    />
  );
}
