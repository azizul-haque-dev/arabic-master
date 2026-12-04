import { AdminAuthBoundary } from "@/components/features/auth/admin-auth-boundary";
import { ConversationListView } from "@/components/features/conversations/conversation-list-view";
import { listConversationsAction } from "@/actions/content/conversation-actions";

export default async function ConversationsPage() {
  const result = await listConversationsAction({ page: 1, limit: 100 });
  return (
    <AdminAuthBoundary>
      <ConversationListView
        key={
          result.success
            ? result.data.items.map((conversation) => `${conversation.id}:${conversation.updatedAt}`).join("|")
            : "conversation-list-error"
        }
        initialConversations={result.success ? result.data.items : []}
        initialError={result.success ? undefined : result.error}
      />
    </AdminAuthBoundary>
  );
}
