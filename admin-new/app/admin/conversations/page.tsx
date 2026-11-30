import { AdminAuthBoundary } from "@/components/features/auth/admin-auth-boundary";
import { ConversationListView } from "@/components/features/conversations/conversation-list-view";

export default function ConversationsPage() {
  return (
    <AdminAuthBoundary>
      <ConversationListView />
    </AdminAuthBoundary>
  );
}
