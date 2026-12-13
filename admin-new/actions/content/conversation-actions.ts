"use server";

import type { ContentActionResult } from "@/lib/content/action-result";
import { callBackend, requireContentAdmin, validationFailure } from "@/lib/content/server";
import { revalidatePath, updateTag } from "next/cache";
import { contentIdSchema } from "@/lib/content/validation";
import type {
  ContentStatus,
  Conversation,
  ConversationMetaFormValues,
  ConversationTurn,
  ConversationTopic,
} from "@/lib/types/content";
import { z } from "zod";

const conversationMetaSchema = z.object({
  title: z.string().trim().min(1).max(200),
  topic: z.string().trim().min(1).max(100).optional(),
  topicId: z.string().trim().min(1).optional(),
});
const conversationImportSchema = z.object({
  title: z.string().trim().min(1).max(200),
  topicId: z.string().trim().min(1),
  dialogue: z.string().trim().min(1).max(20000),
});
const conversationTurnsSchema = z.array(
  z.object({
    speaker: z.string().trim().min(1).max(50),
    sentenceId: contentIdSchema,
    voiceRole: z.enum(["A", "B"]).default("A"),
  }),
).max(100);

const statuses: ContentStatus[] = [
  "DRAFT",
  "IN_REVIEW",
  "APPROVED",
  "PUBLISHED",
  "REJECTED",
  "ARCHIVED",
];

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function normalizeConversationTurn(value: unknown): ConversationTurn {
  if (
    !isRecord(value) ||
    typeof value.id !== "string" ||
    typeof value.order !== "number" ||
    typeof value.speaker !== "string" ||
    typeof value.sentenceId !== "string"
  ) {
    throw new Error("The service returned an invalid conversation turn.");
  }
  const sentence = isRecord(value.sentence) ? value.sentence : null;
  return {
    id: value.id,
    order: value.order,
    speaker: value.speaker,
    sentenceId: value.sentenceId,
    voiceRole: value.voiceRole === "B" ? "B" : "A",
    audioUrl: typeof value.audioUrl === "string" ? value.audioUrl : undefined,
    audioVariant:
      typeof value.audioVariant === "string"
        ? value.audioVariant.toUpperCase()
        : undefined,
    sentence: sentence
      ? {
          entityId: typeof sentence.entityId === "string" ? sentence.entityId : undefined,
          sentenceKey: typeof sentence.sentenceKey === "string" ? sentence.sentenceKey : undefined,
          arabicText: typeof value.arabicText === "string" ? value.arabicText : "",
          meaningEnglish: typeof sentence.meaningEn === "string" ? sentence.meaningEn : "",
          meaningBangla: typeof sentence.meaningBn === "string" ? sentence.meaningBn : "",
          pronunciationEnglish:
            typeof sentence.pronunciationEn === "string"
              ? sentence.pronunciationEn
              : "",
          pronunciationBangla:
            typeof sentence.pronunciationBn === "string"
              ? sentence.pronunciationBn
              : "",
        }
      : null,
  };
}

function normalizeConversation(value: unknown): Conversation {
  if (
    !isRecord(value) ||
    typeof value.id !== "string" ||
    typeof value.conversationKey !== "string" ||
    typeof value.title !== "string" ||
    typeof value.topic !== "string" ||
    typeof value.createdAt !== "string" ||
    typeof value.updatedAt !== "string" ||
    !Array.isArray(value.turns)
  ) {
    throw new Error("The service returned an invalid conversation record.");
  }
  const status = statuses.find((candidate) => candidate === value.status);
  if (!status) throw new Error("The service returned an invalid conversation status.");

  const createdBy = typeof value.createdBy === "string" ? value.createdBy : "Admin";
  return {
    id: value.id,
    conversationKey: value.conversationKey,
    title: value.title,
    topic: value.topic,
    topicId: typeof value.topicId === "string" ? value.topicId : undefined,
    topicName:
      isRecord(value.topicCatalog) && typeof value.topicCatalog.name === "string"
        ? value.topicCatalog.name
        : typeof value.topicName === "string"
          ? value.topicName
          : undefined,
    turns: value.turns.map(normalizeConversationTurn),
    status,
    rejectionReason: typeof value.rejectionReason === "string" ? value.rejectionReason : undefined,
    createdBy,
    createdAt: value.createdAt,
    updatedAt: value.updatedAt,
  };
}

export async function listConversationsAction(
  query?: { search?: string; limit?: number; page?: number },
): Promise<ContentActionResult<{ items: Conversation[]; meta: { total: number } }>> {
  const authorization = await requireContentAdmin();
  if (!authorization.success) return authorization;

  const params = new URLSearchParams();
  params.set("page", String(query?.page ?? 1));
  params.set("limit", String(query?.limit ?? 20));
  if (query?.search?.trim()) params.set("search", query.search.trim());

  try {
    const response = await callBackend(`/conversations?${params.toString()}`);
    if (!response.success) return response;

    const data = response.data;
    if (!isRecord(data) || !Array.isArray(data.items)) {
      throw new Error("The service returned an invalid conversation list.");
    }

    const items: Conversation[] = data.items.map((item: unknown) => {
      if (!isRecord(item)) throw new Error("The service returned an invalid conversation list.");
      const conversation = normalizeConversation({
        ...item,
        conversationKey: item.conversationKey ?? item.id,
        turns: [],
      });
      return {
        ...conversation,
        turnCount: typeof item.turnCount === "number" ? item.turnCount : 0,
      };
    });

    if (!isRecord(data.meta) || typeof data.meta.total !== "number") {
      throw new Error("The service returned invalid conversation pagination data.");
    }
    const total = data.meta.total;

    return { success: true, data: { items, meta: { total } } };
  } catch (error) {
    console.error("[listConversationsAction] Failed to load conversations:", error);
    return {
      success: false,
      code: "SERVER_ERROR",
      error: "Unable to load conversations.",
    };
  }
}

export async function getConversationAction(
  idInput: unknown,
): Promise<ContentActionResult<Conversation>> {
  const authorization = await requireContentAdmin();
  if (!authorization.success) return authorization;
  const id = contentIdSchema.safeParse(idInput);
  if (!id.success) {
    return {
      success: false,
      code: "VALIDATION_ERROR",
      error: "A valid conversation ID is required.",
    };
  }

  try {
    const response = await callBackend(`/conversations/${encodeURIComponent(id.data)}`);
    if (!response.success) return response;
    return { success: true, data: normalizeConversation(response.data) };
  } catch (error) {
    console.error("[getConversationAction] Failed to load conversation:", error);
    return {
      success: false,
      code: "SERVER_ERROR",
      error: "Unable to load conversation.",
    };
  }
}

export async function createConversationAction(
  input: unknown,
): Promise<ContentActionResult<Conversation>> {
  const authorization = await requireContentAdmin();
  if (!authorization.success) return authorization;
  const parsed = conversationMetaSchema.safeParse(input);
  if (!parsed.success) {
    return {
      success: false,
      code: "VALIDATION_ERROR",
      error: parsed.error.issues[0]?.message ?? "Invalid conversation details.",
    };
  }

  try {
    const response = await callBackend("/conversations", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(parsed.data),
    });
    if (!response.success) return response;
    const conversation = normalizeConversation(response.data);
    revalidatePath("/admin/conversations");
    revalidatePath(`/admin/conversations/${encodeURIComponent(conversation.id)}`);
    updateTag("conversations");
    return { success: true, data: conversation };
  } catch (error) {
    console.error("[createConversationAction] Failed to create conversation:", error);
    return {
      success: false,
      code: "SERVER_ERROR",
      error: "Unable to create conversation.",
    };
  }
}

export async function updateConversationAction(
  idInput: unknown,
  input: ConversationMetaFormValues,
): Promise<ContentActionResult<null>> {
  const authorization = await requireContentAdmin();
  if (!authorization.success) return authorization;
  const id = contentIdSchema.safeParse(idInput);
  if (!id.success) {
    return {
      success: false,
      code: "VALIDATION_ERROR",
      error: "A valid conversation ID is required.",
    };
  }
  const parsed = conversationMetaSchema.safeParse(input);
  if (!parsed.success) {
    return {
      success: false,
      code: "VALIDATION_ERROR",
      error: parsed.error.issues[0]?.message ?? "Invalid conversation details.",
    };
  }

  try {
    const response = await callBackend(`/conversations/${encodeURIComponent(id.data)}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(parsed.data),
    });
    if (!response.success) return response;
    revalidatePath("/admin/conversations");
    revalidatePath(`/admin/conversations/${encodeURIComponent(id.data)}`);
    updateTag("conversations");
    return { success: true, data: null };
  } catch (error) {
    console.error("[updateConversationAction] Failed to update conversation:", error);
    return {
      success: false,
      code: "SERVER_ERROR",
      error: "Unable to update conversation.",
    };
  }
}

export async function replaceConversationTurnsAction(
  idInput: unknown,
  turnsInput: unknown,
): Promise<ContentActionResult<Conversation>> {
  const authorization = await requireContentAdmin();
  if (!authorization.success) return authorization;
  const id = contentIdSchema.safeParse(idInput);
  if (!id.success) {
    return {
      success: false,
      code: "VALIDATION_ERROR",
      error: "A valid conversation ID is required.",
    };
  }
  const turns = conversationTurnsSchema.safeParse(turnsInput);
  if (!turns.success) {
    return {
      success: false,
      code: "VALIDATION_ERROR",
      error: turns.error.issues[0]?.message ?? "Invalid conversation turns.",
    };
  }

  try {
    const response = await callBackend(`/conversations/${encodeURIComponent(id.data)}/turns`, {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ turns: turns.data }),
    });
    if (!response.success) return response;
    const conversation = normalizeConversation(response.data);
    revalidatePath("/admin/conversations");
    revalidatePath(`/admin/conversations/${encodeURIComponent(id.data)}`);
    updateTag("conversations");
    return { success: true, data: conversation };
  } catch (error) {
    console.error("[replaceConversationTurnsAction] Failed to save conversation turns:", error);
    return {
      success: false,
      code: "SERVER_ERROR",
      error: "Unable to save conversation turns.",
    };
  }
}

export async function deleteConversationAction(
  idInput: unknown,
): Promise<ContentActionResult<null>> {
  const authorization = await requireContentAdmin();
  if (!authorization.success) return authorization;
  const id = contentIdSchema.safeParse(idInput);
  if (!id.success) {
    return {
      success: false,
      code: "VALIDATION_ERROR",
      error: "A valid conversation ID is required.",
    };
  }
  try {
    const response = await callBackend(`/conversations/${encodeURIComponent(id.data)}`, {
      method: "DELETE",
    });
    if (!response.success) return response;
    revalidatePath("/admin/conversations");
    updateTag("conversations");
    return { success: true, data: null };
  } catch (error) {
    console.error("[deleteConversationAction] Failed to delete conversation:", error);
    return {
      success: false,
      code: "SERVER_ERROR",
      error: "Unable to delete conversation.",
    };
  }
}

export async function listConversationTopicsAction(
  search?: string,
): Promise<ContentActionResult<ConversationTopic[]>> {
  const authorization = await requireContentAdmin();
  if (!authorization.success) return authorization;
  const params = new URLSearchParams();
  if (search?.trim()) params.set("search", search.trim());
  try {
    const response = await callBackend(
      `/conversations/topics${params.size ? `?${params.toString()}` : ""}`,
    );
    if (!response.success) return response;
    if (!Array.isArray(response.data)) throw new Error("Invalid topics response.");
    return {
      success: true,
      data: response.data.map((item: unknown) => {
        if (
          !isRecord(item) ||
          typeof item.id !== "string" ||
          typeof item.topicKey !== "string" ||
          typeof item.name !== "string"
        ) throw new Error("Invalid topic record.");
        return {
          id: item.id,
          topicKey: item.topicKey,
          name: item.name,
          createdAt: typeof item.createdAt === "string" ? item.createdAt : "",
          updatedAt: typeof item.updatedAt === "string" ? item.updatedAt : "",
        };
      }),
    };
  } catch (error) {
    console.error("[listConversationTopicsAction] Failed:", error);
    return { success: false, code: "SERVER_ERROR", error: "Unable to load topics." };
  }
}

export async function createConversationTopicAction(
  nameInput: unknown,
): Promise<ContentActionResult<ConversationTopic>> {
  const authorization = await requireContentAdmin();
  if (!authorization.success) return authorization;
  const parsed = z.object({ name: z.string().trim().min(1).max(100) }).safeParse(
    typeof nameInput === "string" ? { name: nameInput } : nameInput,
  );
  if (!parsed.success) return validationFailure(parsed.error.issues);
  try {
    const response = await callBackend("/conversations/topics", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(parsed.data),
    });
    if (!response.success) return response;
    if (
      !isRecord(response.data) ||
      typeof response.data.id !== "string" ||
      typeof response.data.topicKey !== "string" ||
      typeof response.data.name !== "string"
    ) throw new Error("Invalid topic response.");
    return {
      success: true,
      data: {
        id: response.data.id,
        topicKey: response.data.topicKey,
        name: response.data.name,
        createdAt: typeof response.data.createdAt === "string" ? response.data.createdAt : "",
        updatedAt: typeof response.data.updatedAt === "string" ? response.data.updatedAt : "",
      },
    };
  } catch (error) {
    console.error("[createConversationTopicAction] Failed:", error);
    return { success: false, code: "SERVER_ERROR", error: "Unable to create topic." };
  }
}

export async function importConversationDialogueAction(
  input: unknown,
): Promise<ContentActionResult<Conversation>> {
  const authorization = await requireContentAdmin();
  if (!authorization.success) return authorization;
  const parsed = conversationImportSchema.safeParse(input);
  if (!parsed.success) {
    return {
      success: false,
      code: "VALIDATION_ERROR",
      error: parsed.error.issues[0]?.message ?? "Invalid conversation dialogue.",
    };
  }
  try {
    const response = await callBackend("/conversations/import", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(parsed.data),
    });
    if (!response.success) return response;
    const conversation = normalizeConversation(response.data);
    revalidatePath("/admin/conversations");
    revalidatePath(`/admin/conversations/${encodeURIComponent(conversation.id)}`);
    updateTag("conversations");
    return { success: true, data: conversation };
  } catch (error) {
    console.error("[importConversationDialogueAction] Failed:", error);
    return {
      success: false,
      code: "SERVER_ERROR",
      error: "Unable to import conversation.",
    };
  }
}

export async function updateConversationStatusAction(
  idInput: unknown,
  status: ContentStatus,
  rejectionReason?: string,
): Promise<ContentActionResult<{ status: ContentStatus; rejectionReason?: string | null }>> {
  const authorization = await requireContentAdmin();
  if (!authorization.success) return authorization;

  const id = contentIdSchema.safeParse(idInput);
  if (!id.success) return validationFailure(id.error.issues);

  try {
    const response = await callBackend(`/conversations/${encodeURIComponent(id.data)}/status`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ status, rejectionReason }),
    });
    if (!response.success) return response;
    revalidatePath("/admin/conversations");
    revalidatePath(`/admin/conversations/${encodeURIComponent(id.data)}`);
    updateTag("conversations");
    return { success: true, data: response.data as { status: ContentStatus; rejectionReason?: string | null } };
  } catch (error) {
    console.error("[updateConversationStatusAction] Failed to update conversation status:", error);
    return {
      success: false,
      code: "SERVER_ERROR",
      error: "Unable to update conversation status.",
    };
  }
}
