import { Suspense } from "react";
import { AdminAuthBoundary } from "@/components/features/auth/admin-auth-boundary";
import { AdminListSkeleton } from "@/components/layout/admin-skeletons";
import { WordListView } from "@/components/features/words/word-list-view";
import { queryFromUnknown, wordListQuerySchema } from "@/lib/content/validation";
import { getWordsForAdmin } from "@/lib/words/data";

interface PageProps {
  searchParams?: Promise<Record<string, string | string[] | undefined>>;
}

export default function WordsPage({ searchParams }: PageProps) {
  return (
    <AdminAuthBoundary>
      <Suspense fallback={<AdminListSkeleton variant="words" />}>
        <WordListData searchParams={searchParams} />
      </Suspense>
    </AdminAuthBoundary>
  );
}

async function WordListData({ searchParams }: PageProps) {
  const resolvedParams = searchParams ? await searchParams : {};
  const query = wordListQuerySchema.parse(queryFromUnknown(resolvedParams));
  const result = await getWordsForAdmin(query);

  return <WordListView initialWords={result.items} initialMeta={result.meta} />;
}
