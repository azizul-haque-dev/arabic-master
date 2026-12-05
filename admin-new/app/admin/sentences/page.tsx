import { Suspense } from "react";
import { AdminAuthBoundary } from "@/components/features/auth/admin-auth-boundary";
import { AdminListSkeleton } from "@/components/layout/admin-skeletons";
import { SentenceListView } from "@/components/features/sentences/sentence-list-view";
import { getSentencesForAdmin } from "@/lib/sentences/data";
import { contentListQuerySchema, queryFromUnknown } from "@/lib/content/validation";

const PAGE_LIMIT = 20;

interface PageProps {
  searchParams?: Promise<Record<string, string | string[] | undefined>>;
}

export default function SentencesPage({ searchParams }: PageProps) {
  return (
    <AdminAuthBoundary>
      <Suspense fallback={<AdminListSkeleton variant="sentences" />}>
        <SentenceListData searchParams={searchParams} />
      </Suspense>
    </AdminAuthBoundary>
  );
}

async function SentenceListData({ searchParams }: PageProps) {
  const resolvedParams = searchParams ? await searchParams : {};
  const parsed = contentListQuerySchema.safeParse(
    queryFromUnknown({ ...resolvedParams, limit: PAGE_LIMIT }),
  );
  const query = parsed.success
    ? parsed.data
    : { page: 1, limit: PAGE_LIMIT };
  const result = await getSentencesForAdmin(query);

  return <SentenceListView initialSentences={result.items} initialMeta={result.meta} />;
}
