import "server-only";

import { redirect } from "next/navigation";
import type { ContentListQuery } from "@/lib/content/validation";
import { readBackend, requireContentAdmin } from "@/lib/content/server";
import { normalizeSentence, normalizeSentenceList, type SentenceListResponse } from "./api";
import { normalizeWord } from "@/lib/words/api";
import type { Sentence, Word } from "@/lib/types/content";

function buildQuery(query: ContentListQuery): string {
  const params = new URLSearchParams();
  params.set("page", String(query.page));
  params.set("limit", String(query.limit));
  if (query.search) params.set("search", query.search);
  if (query.category) params.set("category", query.category);
  if (query.status) params.set("status", query.status);
  if (query.sentenceType) params.set("sentenceType", query.sentenceType);
  if (query.audio) params.set("audio", query.audio);
  return params.toString();
}

export async function requestSentenceList(query: ContentListQuery): Promise<SentenceListResponse> {
  try {
    const endpoint = query.sentenceType === "SHORT" ? "/sentences/short" : "/sentences";
    const result = await readBackend(`${endpoint}?${buildQuery(query)}`);
    if (!result.ok) {
      throw new Error(`GET ${endpoint} failed with HTTP ${result.status}.`);
    }
    return normalizeSentenceList(result.data);
  } catch (error) {
    console.error("[requestSentenceList] Failed to load sentences:", error);
    throw new Error("Unable to load sentences. Please try again.");
  }
}

export async function requestSentenceById(id: string): Promise<Sentence | null> {
  try {
    const result = await readBackend(`/sentences/${encodeURIComponent(id)}`);
    if (!result.ok) {
      if (result.status === 404) return null;
      throw new Error(`GET /sentences/:id failed with HTTP ${result.status}.`);
    }
    return normalizeSentence(result.data);
  } catch (error) {
    console.error("[requestSentenceById] Failed to load sentence:", error);
    throw new Error("Unable to load sentence. Please try again.");
  }
}

export async function getSentencesForAdmin(query: ContentListQuery): Promise<SentenceListResponse> {
  const authorization = await requireContentAdmin();
  if (!authorization.success) {
    if (authorization.code === "UNAUTHORIZED") redirect("/login");
    if (authorization.code === "FORBIDDEN") redirect("/403");
    throw new Error(authorization.error);
  }
  return requestSentenceList(query);
}

export async function getShortSentencesForAdmin(
  query: Omit<ContentListQuery, "sentenceType">,
): Promise<SentenceListResponse> {
  return getSentencesForAdmin({ ...query, sentenceType: "SHORT" });
}

export async function getSentenceForAdmin(
  id: string,
): Promise<{ sentence: Sentence; relatedWord?: Word } | null> {
  const authorization = await requireContentAdmin();
  if (!authorization.success) {
    if (authorization.code === "UNAUTHORIZED") redirect("/login");
    if (authorization.code === "FORBIDDEN") redirect("/403");
    throw new Error(authorization.error);
  }
  const sentence = await requestSentenceById(id);
  if (!sentence) return null;

  const [listResult, relatedWordResult] = await Promise.all([
    sentence.arabicText
      ? Promise.resolve(null)
      : requestSentenceList({
          page: 1,
          limit: 100,
          search: sentence.meaningEnglish || undefined,
        }),
    sentence.relatedWordId
      ? readBackend(`/words/${encodeURIComponent(sentence.relatedWordId)}`)
      : Promise.resolve(null),
  ]);

  const sentenceWithText = listResult?.items.find((item) => item.id === sentence.id);
  let relatedWord: Word | undefined;
  if (relatedWordResult && !relatedWordResult.ok && relatedWordResult.status !== 404) {
    throw new Error("Unable to load the related word. Please try again.");
  }
  if (relatedWordResult?.ok) {
    relatedWord = normalizeWord(relatedWordResult.data);
  }

  return {
    sentence: {
      ...sentence,
      arabicText: sentence.arabicText || sentenceWithText?.arabicText || "",
    },
    relatedWord,
  };
}

export async function getSentencesForWordAdmin(wordId: string): Promise<Sentence[]> {
  const authorization = await requireContentAdmin();
  if (!authorization.success) {
    if (authorization.code === "UNAUTHORIZED") redirect("/login");
    if (authorization.code === "FORBIDDEN") redirect("/403");
    throw new Error(authorization.error);
  }

  try {
    const query = new URLSearchParams({
      page: "1",
      limit: "100",
      relatedWordId: wordId,
    });
    const result = await readBackend(`/sentences?${query.toString()}`);
    if (!result.ok) {
      throw new Error(`GET /sentences failed with HTTP ${result.status}.`);
    }
    return normalizeSentenceList(result.data).items;
  } catch (error) {
    console.error("[getSentencesForWordAdmin] Failed to load linked sentences:", error);
    throw new Error("Unable to load sentences for this word. Please try again.");
  }
}
