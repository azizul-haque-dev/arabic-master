"use server";

import { revalidatePath, updateTag } from "next/cache";
import type { ContentActionResult } from "@/lib/content/action-result";
import { callBackend, requireContentAdmin, validationFailure } from "@/lib/content/server";
import {
  contentIdSchema,
  contentListQuerySchema,
  aiJobQueueResponseSchema,
  aiJobStatusSchema,
  generateSentenceListSchema,
  generateSentenceSchema,
  queryFromUnknown,
  sentenceCreateSchema,
  sentenceStatusSchema,
  sentenceUpdateSchema,
  wordSentenceBatchJobStatusSchema,
} from "@/lib/content/validation";
import { requestSentenceById, requestSentenceList } from "@/lib/sentences/data";
import { normalizeSentence, type SentenceListResponse } from "@/lib/sentences/api";
import type { ContentStatus, Sentence } from "@/lib/types/content";

function toFailure<T>(
  result: Extract<ContentActionResult<unknown>, { success: false }>,
): ContentActionResult<T> {
  return result;
}

function safeFailure<T>(): ContentActionResult<T> {
  return {
    success: false,
    code: "SERVER_ERROR",
    error: "The request could not be completed. Please try again.",
  };
}

function revalidateSentencePaths(id?: string) {
  revalidatePath("/admin/sentences");
  revalidatePath("/admin/short-sentences");
  updateTag("sentences");
  if (id) {
    revalidatePath(`/admin/sentences/${encodeURIComponent(id)}`);
  }
}

export async function listSentencesAction(
  input: unknown,
): Promise<ContentActionResult<SentenceListResponse>> {
  const authorization = await requireContentAdmin();
  if (!authorization.success) return toFailure(authorization);

  const parsed = contentListQuerySchema.safeParse(queryFromUnknown(input));
  if (!parsed.success) return validationFailure(parsed.error.issues);

  try {
    return { success: true, data: await requestSentenceList(parsed.data) };
  } catch {
    return {
      success: false,
      code: "SERVER_ERROR",
      error: "Unable to load sentences. Please try again.",
    };
  }
}

export async function getSentenceAction(idInput: unknown): Promise<ContentActionResult<Sentence>> {
  const authorization = await requireContentAdmin();
  if (!authorization.success) return toFailure(authorization);

  const id = contentIdSchema.safeParse(idInput);
  if (!id.success) return validationFailure(id.error.issues);

  try {
    const sentence = await requestSentenceById(id.data);
    return sentence
      ? { success: true, data: sentence }
      : { success: false, code: "NOT_FOUND", error: "This sentence no longer exists." };
  } catch {
    return {
      success: false,
      code: "SERVER_ERROR",
      error: "Unable to load sentence. Please try again.",
    };
  }
}

export async function createSentenceAction(input: unknown): Promise<ContentActionResult<Sentence>> {
  const authorization = await requireContentAdmin();
  if (!authorization.success) return toFailure(authorization);

  const parsed = sentenceCreateSchema.safeParse(input);
  if (!parsed.success) return validationFailure(parsed.error.issues);

  try {
    const endpoint = parsed.data.sentenceType === "SHORT" ? "/sentences/short" : "/sentences";
    const response = await callBackend(endpoint, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(parsed.data),
    });
    if (!response.success) return toFailure(response);
    const sentence = normalizeSentence(response.data);
    revalidateSentencePaths();
    return { success: true, data: sentence };
  } catch {
    return safeFailure();
  }
}

export async function updateSentenceAction(
  idInput: unknown,
  input: unknown,
): Promise<ContentActionResult<Sentence>> {
  const authorization = await requireContentAdmin();
  if (!authorization.success) return toFailure(authorization);

  const id = contentIdSchema.safeParse(idInput);
  if (!id.success) return validationFailure(id.error.issues);
  const parsed = sentenceUpdateSchema.safeParse(input);
  if (!parsed.success) return validationFailure(parsed.error.issues);

  try {
    const response = await callBackend(`/sentences/${encodeURIComponent(id.data)}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(parsed.data),
    });
    if (!response.success) return toFailure(response);
    const sentence = normalizeSentence(response.data);
    revalidateSentencePaths(id.data);
    return { success: true, data: sentence };
  } catch {
    return safeFailure();
  }
}

export async function updateSentenceStatusAction(
  idInput: unknown,
  status: ContentStatus,
  rejectionReason?: string,
): Promise<ContentActionResult<Sentence>> {
  const authorization = await requireContentAdmin();
  if (!authorization.success) return toFailure(authorization);

  const id = contentIdSchema.safeParse(idInput);
  if (!id.success) return validationFailure(id.error.issues);

  const parsed = sentenceStatusSchema.safeParse({ status, rejectionReason });
  if (!parsed.success) return validationFailure(parsed.error.issues);

  try {
    const response = await callBackend(`/sentences/${encodeURIComponent(id.data)}/status`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(parsed.data),
    });
    if (!response.success) return toFailure(response);
    const sentence = normalizeSentence(response.data);
    revalidateSentencePaths(id.data);
    return { success: true, data: sentence };
  } catch {
    return safeFailure();
  }
}

export async function deleteSentenceAction(idInput: unknown): Promise<ContentActionResult<null>> {
  const authorization = await requireContentAdmin();
  if (!authorization.success) return toFailure(authorization);

  const id = contentIdSchema.safeParse(idInput);
  if (!id.success) return validationFailure(id.error.issues);
  const response = await callBackend(`/sentences/${encodeURIComponent(id.data)}`, { method: "DELETE" });
  if (!response.success) return toFailure(response);
  revalidateSentencePaths(id.data);
  revalidatePath("/admin/conversations");
  revalidatePath("/admin/lessons");
  return { success: true, data: null };
}

export async function generateSentenceAction(input: unknown): Promise<ContentActionResult<Sentence>> {
  const authorization = await requireContentAdmin();
  if (!authorization.success) return toFailure(authorization);

  const parsed = generateSentenceSchema.safeParse(input);
  if (!parsed.success) return validationFailure(parsed.error.issues);

  try {
    const endpoint = parsed.data.sentenceType === "SHORT" ? "/sentences/short/ai" : "/sentences/ai";
    const response = await callBackend(endpoint, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        query: parsed.data.query,
        ...(parsed.data.sentenceType ? { sentenceType: parsed.data.sentenceType } : {}),
        ...(parsed.data.linkWords !== undefined ? { linkWords: parsed.data.linkWords } : {}),
        ...(parsed.data.relatedWordId ? { relatedWordId: parsed.data.relatedWordId } : {}),
      }),
    });
    if (!response.success) return toFailure(response);
    const sentence = normalizeSentence(response.data);
    revalidateSentencePaths();
    return { success: true, data: sentence };
  } catch {
    return safeFailure();
  }
}

export async function generateSentencesFromWordAction(
  wordIdInput: unknown,
): Promise<ContentActionResult<{ jobId: string; queued: boolean }>> {
  const authorization = await requireContentAdmin();
  if (!authorization.success) return toFailure(authorization);

  const wordId = contentIdSchema.safeParse(wordIdInput);
  if (!wordId.success) return validationFailure(wordId.error.issues);

  try {
    const response = await callBackend(
      `/sentences/from-word/${encodeURIComponent(wordId.data)}/ai`,
      { method: "POST" },
    );
    if (!response.success) return toFailure(response);
    const queued = aiJobQueueResponseSchema.safeParse(response.data);
    if (!queued.success) return safeFailure();
    return { success: true, data: queued.data };
  } catch {
    return safeFailure();
  }
}

export async function getWordSentenceBatchJobStatusAction(
  jobIdInput: unknown,
): Promise<
  ContentActionResult<{
    jobId: string;
    wordId: string;
    state: string;
    sentenceIds: string[];
    failedReason: string | null;
  }>
> {
  const authorization = await requireContentAdmin();
  if (!authorization.success) return toFailure(authorization);

  const jobId = contentIdSchema.safeParse(jobIdInput);
  if (!jobId.success) return validationFailure(jobId.error.issues);

  const response = await callBackend(
    `/sentences/from-word/ai/jobs/${encodeURIComponent(jobId.data)}`,
  );
  if (!response.success) return toFailure(response);

  const status = wordSentenceBatchJobStatusSchema.safeParse(response.data);
  if (!status.success) return safeFailure();
  if (status.data.state === "completed") {
    revalidateSentencePaths();
    revalidatePath(`/admin/words/${encodeURIComponent(status.data.wordId)}`);
  }
  return { success: true, data: status.data };
}

export interface SentenceBatchResult {
  query: string;
  success: boolean;
  sentenceId?: string;
  jobId?: string | null;
  queued?: boolean;
  error?: string;
}

export async function generateSentenceListAction(
  input: unknown,
): Promise<ContentActionResult<SentenceBatchResult[]>> {
  const authorization = await requireContentAdmin();
  if (!authorization.success) return toFailure(authorization);

  const parsed = generateSentenceListSchema.safeParse(input);
  if (!parsed.success) return validationFailure(parsed.error.issues);

  try {
    const endpoint =
      parsed.data.sentenceType === "SHORT" ? "/sentences/short/ai/list" : "/sentences/ai/list";
    const response = await callBackend(endpoint, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        query: parsed.data.query,
        ...(parsed.data.sentenceType ? { sentenceType: parsed.data.sentenceType } : {}),
        ...(parsed.data.linkWords !== undefined ? { linkWords: parsed.data.linkWords } : {}),
        ...(parsed.data.relatedWordId ? { relatedWordId: parsed.data.relatedWordId } : {}),
      }),
    });
    if (!response.success) return toFailure(response);
    revalidateSentencePaths();
    return {
      success: true,
      data: Array.isArray(response.data) ? (response.data as SentenceBatchResult[]) : [],
    };
  } catch {
    return safeFailure();
  }
}

export async function regenerateSentenceAction(
  idInput: unknown,
): Promise<ContentActionResult<{ sentenceId: string; jobId: string; queued: boolean }>> {
  const authorization = await requireContentAdmin();
  if (!authorization.success) return toFailure(authorization);

  const id = contentIdSchema.safeParse(idInput);
  if (!id.success) return validationFailure(id.error.issues);

  try {
    const response = await callBackend(`/sentences/${encodeURIComponent(id.data)}/generate`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
    });
    if (!response.success) return toFailure(response);
    revalidateSentencePaths(id.data);
    return {
      success: true,
      data: response.data as { sentenceId: string; jobId: string; queued: boolean },
    };
  } catch {
    return safeFailure();
  }
}

export async function regenerateSentenceContextAction(
  idInput: unknown,
): Promise<ContentActionResult<{ jobId: string; queued: boolean }>> {
  const authorization = await requireContentAdmin();
  if (!authorization.success) return toFailure(authorization);

  const id = contentIdSchema.safeParse(idInput);
  if (!id.success) return validationFailure(id.error.issues);

  const response = await callBackend(
    `/sentences/${encodeURIComponent(id.data)}/regenerate-context`,
    { method: "POST" },
  );
  if (!response.success) return toFailure(response);

  const queued = aiJobQueueResponseSchema.safeParse(response.data);
  if (!queued.success) return safeFailure();

  revalidateSentencePaths(id.data);
  return { success: true, data: queued.data };
}

export async function regenerateSentenceFeminineFormAction(
  idInput: unknown,
): Promise<ContentActionResult<{ jobId: string; queued: boolean }>> {
  const authorization = await requireContentAdmin();
  if (!authorization.success) return toFailure(authorization);

  const id = contentIdSchema.safeParse(idInput);
  if (!id.success) return validationFailure(id.error.issues);

  const response = await callBackend(
    `/sentences/${encodeURIComponent(id.data)}/regenerate-feminine-form`,
    { method: "POST" },
  );
  if (!response.success) return toFailure(response);

  const queued = aiJobQueueResponseSchema.safeParse(response.data);
  if (!queued.success) return safeFailure();

  revalidateSentencePaths(id.data);
  return { success: true, data: queued.data };
}

export async function regenerateSentenceBanglaPronunciationAction(
  idInput: unknown,
): Promise<ContentActionResult<{ jobId: string; queued: boolean }>> {
  const authorization = await requireContentAdmin();
  if (!authorization.success) return toFailure(authorization);

  const id = contentIdSchema.safeParse(idInput);
  if (!id.success) return validationFailure(id.error.issues);

  const response = await callBackend(
    `/sentences/${encodeURIComponent(id.data)}/regenerate-pronunciation-bn`,
    { method: "POST" },
  );
  if (!response.success) return toFailure(response);

  const queued = aiJobQueueResponseSchema.safeParse(response.data);
  if (!queued.success) return safeFailure();

  revalidateSentencePaths(id.data);
  return { success: true, data: queued.data };
}

export async function getSentenceAiJobStatusAction(
  idInput: unknown,
): Promise<ContentActionResult<{ state: string; failedReason: string | null }>> {
  const authorization = await requireContentAdmin();
  if (!authorization.success) return toFailure(authorization);

  const id = contentIdSchema.safeParse(idInput);
  if (!id.success) return validationFailure(id.error.issues);

  const response = await callBackend(
    `/sentences/ai/jobs/${encodeURIComponent(id.data)}`,
  );
  if (!response.success) return toFailure(response);

  const status = aiJobStatusSchema.safeParse(response.data);
  if (!status.success) return safeFailure();
  return { success: true, data: status.data };
}

export async function resyncSentenceWordsAction(idInput: unknown): Promise<ContentActionResult<null>> {
  const authorization = await requireContentAdmin();
  if (!authorization.success) return toFailure(authorization);

  const id = contentIdSchema.safeParse(idInput);
  if (!id.success) return validationFailure(id.error.issues);
  const response = await callBackend(`/sentences/${encodeURIComponent(id.data)}/resync-words`, {
    method: "POST",
  });
  if (!response.success) return toFailure(response);
  revalidateSentencePaths(id.data);
  return { success: true, data: null };
}
