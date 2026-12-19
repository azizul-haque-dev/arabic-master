"use client";

import { ConversationMetaDialog } from "@/components/features/conversations/conversation-meta-dialog";
import {
  ContentDataTable,
  type DataTableColumn,
} from "@/components/shared/content-data-table";
import { ContentStatusFilter } from "@/components/shared/content-filters";
import { ContentPageHeader } from "@/components/shared/content-page-header";
import { ContentSearch } from "@/components/shared/content-search";
import { ContentStatusBadge } from "@/components/shared/content-status-badge";
import { DeleteConfirmationDialog } from "@/components/shared/delete-confirmation-dialog";
import { EmptyState } from "@/components/shared/empty-state";
import { Button } from "@/components/ui/button";
import { useRole } from "@/lib/role-context";
import type {
  ContentStatus,
  Conversation,
  ConversationMetaFormValues,
} from "@/lib/types/content";
import { MessagesSquare, Plus, Trash2 } from "lucide-react";
import { useRouter, useSearchParams } from "next/navigation";
import { useMemo, useState } from "react";
import {
  createConversationAction,
  deleteConversationAction,
} from "@/actions/content/conversation-actions";

const CONTENT_STATUSES: ContentStatus[] = [
  "DRAFT",
  "IN_REVIEW",
  "APPROVED",
  "PUBLISHED",
  "REJECTED",
  "ARCHIVED",
];

function replaceConversationListUrl(
  updates: Partial<{ search: string; status: ContentStatus[] }>,
) {
  const params = new URLSearchParams(window.location.search);
  if ("search" in updates) {
    if (updates.search) params.set("search", updates.search);
    else params.delete("search");
  }
  if ("status" in updates) {
    params.delete("status");
    for (const status of updates.status ?? []) params.append("status", status);
  }
  const query = params.toString();
  const nextUrl = `${window.location.pathname}${query ? `?${query}` : ""}${window.location.hash}`;
  if (nextUrl !== `${window.location.pathname}${window.location.search}${window.location.hash}`) {
    window.history.replaceState(null, "", nextUrl);
  }
}

export function ConversationListView({
  initialConversations,
  initialError,
}: {
  initialConversations: Conversation[];
  initialError?: string;
}) {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { role } = useRole();

  const [conversations, setConversations] =
    useState<Conversation[]>(initialConversations);
  const searchParamsString = searchParams.toString();
  const search = searchParams.get("search") ?? "";
  const statusFilter = useMemo(
    () =>
      new Set(
        new URLSearchParams(searchParamsString)
          .getAll("status")
          .filter((status): status is ContentStatus =>
            CONTENT_STATUSES.some((candidate) => candidate === status),
          ),
      ),
    [searchParamsString],
  );
  const [createOpen, setCreateOpen] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<Conversation | null>(null);
  const [actionError, setActionError] = useState(initialError ?? null);

  const filtered = useMemo(() => {
    return conversations.filter((c) => {
      const matchesStatus =
        statusFilter.size === 0 || statusFilter.has(c.status);
      const needle = search.trim().toLowerCase();
      const matchesSearch =
        !needle ||
        c.title.toLowerCase().includes(needle) ||
        c.topic.toLowerCase().includes(needle) ||
        c.topicName?.toLowerCase().includes(needle) ||
        c.conversationKey.toLowerCase().includes(needle);
      return matchesStatus && matchesSearch;
    });
  }, [conversations, search, statusFilter]);

  async function handleCreate(values: ConversationMetaFormValues) {
    setActionError(null);
    const result = await createConversationAction(values);
    if (!result.success) throw new Error(result.error);
    router.push(`/admin/conversations/${result.data.id}`);
  }

  async function handleDelete(conversation: Conversation) {
    setActionError(null);
    const result = await deleteConversationAction(conversation.id);
    if (!result.success) {
      setActionError(result.error);
      return;
    }
    setConversations((prev) => prev.filter((c) => c.id !== conversation.id));
    setDeleteTarget(null);
    router.refresh();
  }

  const columns: DataTableColumn<Conversation>[] = [
    {
      key: "title",
      header: "Conversation",
      cell: (c) => (
        <div>
          <p className="font-medium text-[var(--color-text)]">{c.title}</p>
          <p className="text-xs text-[var(--color-text-muted)]">
            {c.conversationKey}
          </p>
        </div>
      ),
    },
    {
      key: "topic",
      header: "Topic",
      cell: (c) => (
        <span className="text-[var(--color-text-secondary)]">{c.topicName ?? c.topic}</span>
      ),
    },
    {
      key: "turns",
      header: "Sentences",
      cell: (c) => (
        <span className="text-xs text-[var(--color-text-muted)]">
          {c.turnCount ?? c.turns.length} sentence{(c.turnCount ?? c.turns.length) !== 1 ? "s" : ""}
        </span>
      ),
    },
    {
      key: "lesson",
      header: "Lesson",
      cell: (c) => (
        <span className="text-xs text-[var(--color-text-muted)]">
          {c.lessonName ?? "—"}
        </span>
      ),
    },
    {
      key: "status",
      header: "Status",
      cell: (c) => <ContentStatusBadge status={c.status} />,
    },
    {
      key: "actions",
      header: "",
      className: "text-right",
      cell: (c) => (
        <div
          className="flex justify-end gap-1"
          onClick={(ev) => ev.stopPropagation()}
        >
          {role === "ADMIN" ? (
            <Button
              variant="ghost"
              size="icon"
              aria-label={`Delete ${c.conversationKey}`}
              onClick={() => setDeleteTarget(c)}
            >
              <Trash2 className="h-4 w-4 text-[var(--color-text-muted)]" />
            </Button>
          ) : null}
        </div>
      ),
    },
  ];

  return (
    <div className="flex flex-col gap-6">
      <ContentPageHeader
        title="Conversations"
        description="Real-world dialogues built from sentences — never built directly from Arabic entities."
        primaryAction={
          <Button onClick={() => setCreateOpen(true)} className="create-action-button">
            <Plus className="h-4 w-4" aria-hidden="true" />
            Create conversation
          </Button>
        }
      />

      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex flex-1 flex-col gap-3 sm:flex-row sm:items-center">
          <ContentSearch
            value={search}
            onChange={(value) => replaceConversationListUrl({ search: value })}
            placeholder="Search title, topic, or ID..."
          />
          <ContentStatusFilter
            selected={statusFilter}
            onChange={(next) =>
              replaceConversationListUrl({ status: Array.from(next) })
            }
            options={CONTENT_STATUSES}
          />
        </div>
        <p className="text-xs text-[var(--color-text-muted)]">
          {filtered.length}{" "}
          {filtered.length === 1 ? "conversation" : "conversations"}
        </p>
      </div>

      {actionError ? (
        <div role="alert" className="text-sm text-[var(--color-error-text)]">
          {actionError}
        </div>
      ) : null}

      {filtered.length === 0 ? (
        <EmptyState
          icon={MessagesSquare}
          title="No conversations yet"
          description="Create your first conversation to start building real-world Arabic practice."
          action={
            <Button onClick={() => setCreateOpen(true)} className="create-action-button">
              <Plus className="h-4 w-4" aria-hidden="true" />
              Create conversation
            </Button>
          }
        />
      ) : (
        <ContentDataTable
          columns={columns}
          rows={filtered}
          rowKey={(c) => c.id}
          getRowHref={(c) => `/admin/conversations/${c.id}`}
          onRowClick={(c) => router.push(`/admin/conversations/${c.id}`)}
          renderMobileCard={(c) => (
            <div className="flex flex-col gap-2">
              <div className="flex items-start justify-between">
                <div>
                  <p className="font-medium text-[var(--color-text)]">
                    {c.title}
                  </p>
                  <p className="text-xs text-[var(--color-text-muted)]">
                    {c.conversationKey}
                  </p>
                </div>
                <ContentStatusBadge status={c.status} />
              </div>
              <div className="flex items-center justify-between text-xs text-[var(--color-text-muted)]">
                <span>{c.topic}</span>
                <span>{c.turnCount ?? c.turns.length} sentences</span>
              </div>
            </div>
          )}
        />
      )}

      <ConversationMetaDialog
        open={createOpen}
        onOpenChange={setCreateOpen}
        onSave={handleCreate}
        onImported={async (conversation) => {
          router.push(`/admin/conversations/${conversation.id}`);
        }}
      />

      <DeleteConfirmationDialog
        open={Boolean(deleteTarget)}
        onOpenChange={(open) => !open && setDeleteTarget(null)}
        title="Delete this conversation?"
        description="This action cannot be undone. Conversations used in lessons cannot be deleted."
        onConfirm={() => deleteTarget ? handleDelete(deleteTarget) : undefined}
      />
    </div>
  );
}
