import { Suspense } from "react";
import { connection } from "next/server";
import { notFound } from "next/navigation";
import { AdminAuthBoundary } from "@/components/features/auth/admin-auth-boundary";
import { AdminDetailSkeleton } from "@/components/layout/admin-skeletons";
import { ConversationDetailView } from "@/components/features/conversations/conversation-detail-view";
import { getConversationAction } from "@/actions/content/conversation-actions";

async function ConversationDetailData({
  params,
}: {
  params: Promise<{ conversationId: string }>;
}) {
  await connection();
  const { conversationId } = await params;
  const result = await getConversationAction(conversationId);
  if (!result.success) {
    if (result.code === "NOT_FOUND") notFound();
    throw new Error(result.error);
  }
  return <ConversationDetailView initialConversation={result.data} />;
}

export default function ConversationDetailPage({
  params,
}: {
  params: Promise<{ conversationId: string }>;
}) {
  return (
    <AdminAuthBoundary>
      <Suspense fallback={<AdminDetailSkeleton variant="conversation" />}>
        <ConversationDetailData params={params} />
      </Suspense>
    </AdminAuthBoundary>
  );
}
