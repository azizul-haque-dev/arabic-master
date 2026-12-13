import type {
  ArabicEntity,
  ArabicEntityLessonReference,
  ArabicEntitySentenceReference,
  ArabicEntityWordReference,
  ContentStatus,
} from "@/lib/types/content";

export interface ArabicEntityListResponse {
  items: ArabicEntity[];
  meta: {
    page: number;
    limit: number;
    total: number;
    totalPages: number;
  };
}

export interface ArabicEntityCreatePayload {
  arabicText: string;
  meaningBangla?: string;
  meaningEnglish?: string;
  pronunciationBangla?: string;
  pronunciationEnglish?: string;
  status?: ContentStatus;
}

export type ArabicEntityUpdatePayload = Partial<ArabicEntityCreatePayload> & {
  rejectionReason?: string;
};

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function requiredString(record: Record<string, unknown>, key: string): string {
  const value = record[key];
  if (typeof value !== "string") {
    throw new Error(`The service returned an invalid Arabic entity record: missing string ${key}`);
  }
  return value;
}

function optionalString(...values: unknown[]): string | undefined {
  return values.find((value): value is string => typeof value === "string" && value.length > 0);
}

function normalizeStatus(value: unknown): ContentStatus {
  if (
    value === "DRAFT" ||
    value === "IN_REVIEW" ||
    value === "APPROVED" ||
    value === "PUBLISHED" ||
    value === "REJECTED" ||
    value === "ARCHIVED"
  ) {
    return value;
  }
  return "DRAFT";
}

function normalizeLinkedWords(value: unknown): ArabicEntityWordReference[] | undefined {
  if (!Array.isArray(value)) return undefined;
  return value.map((item) => {
    if (!isRecord(item)) {
      throw new Error("The service returned an invalid linked Word record.");
    }
    return {
      id: requiredString(item, "id"),
      wordKey: requiredString(item, "wordKey"),
      meaningEnglish: requiredString(item, "meaningEn"),
      meaningBangla: requiredString(item, "meaningBn"),
    };
  });
}

function normalizeLinkedSentences(value: unknown): ArabicEntitySentenceReference[] | undefined {
  if (!Array.isArray(value)) return undefined;
  return value.map((item) => {
    if (
      !isRecord(item) ||
      (item.sentenceType !== "SHORT" && item.sentenceType !== "LONG")
    ) {
      throw new Error("The service returned an invalid linked Sentence record.");
    }
    return {
      id: requiredString(item, "id"),
      sentenceKey: requiredString(item, "sentenceKey"),
      meaningEnglish: requiredString(item, "meaningEn"),
      meaningBangla: requiredString(item, "meaningBn"),
      sentenceType: item.sentenceType,
    };
  });
}

function normalizeLinkedLessons(value: unknown): ArabicEntityLessonReference[] | undefined {
  if (!Array.isArray(value)) return undefined;
  return value.map((item) => {
    const isConnectionType = (
      type: unknown,
    ): type is ArabicEntityLessonReference["connectionTypes"][number] =>
      type === "WORD" || type === "SENTENCE" || type === "CONVERSATION";
    if (
      !isRecord(item) ||
      !Array.isArray(item.connectionTypes) ||
      !item.connectionTypes.every(isConnectionType)
    ) {
      throw new Error("The service returned an invalid linked Lesson record.");
    }
    return {
      id: requiredString(item, "id"),
      lessonKey: requiredString(item, "lessonKey"),
      title: requiredString(item, "title"),
      status: normalizeStatus(item.status),
      sectionTitle: typeof item.sectionTitle === "string" ? item.sectionTitle : null,
      courseTitle: typeof item.courseTitle === "string" ? item.courseTitle : null,
      connectionTypes: item.connectionTypes,
    };
  });
}

export function normalizeArabicEntity(raw: unknown): ArabicEntity {
  if (!isRecord(raw)) {
    return {
      id: "unknown",
      entityKey: "AE-0000",
      arabicText: "",
      normalizedText: "",
      meaningBangla: "",
      meaningEnglish: "",
      pronunciationBangla: "",
      pronunciationEnglish: "",
      hasAudio: false,
      status: "DRAFT",
      wordUsageCount: 0,
      sentenceUsageCount: 0,
      conversationUsageCount: 0,
      lessonUsageCount: 0,
      createdBy: "Content Admin",
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };
  }

  const id = typeof raw.id === "string" && raw.id ? raw.id : String(raw.id || "unknown");
  const entityKey = optionalString(raw.entityKey) ?? `AE-${id.slice(0, 4)}`;
  const arabicText = optionalString(raw.arabicText, raw.text, raw.arabic) ?? "";
  const normalizedText = optionalString(raw.normalizedText) ?? arabicText;
  const meaningBangla = optionalString(raw.meaningBangla, raw.meaningBn) ?? "";
  const meaningEnglish = optionalString(raw.meaningEnglish, raw.meaningEn) ?? "";
  const pronunciationBangla = optionalString(raw.pronunciationBangla, raw.pronunciationBn) ?? "";
  const pronunciationEnglish = optionalString(raw.pronunciationEnglish, raw.pronunciationEn) ?? "";

  const audioUrl = typeof raw.audioUrl === "string" && raw.audioUrl.length > 0 ? raw.audioUrl : undefined;
  const hasAudio = Boolean(raw.hasAudio) || Boolean(audioUrl);
  const hasDefaultAudio =
    typeof raw.hasDefaultAudio === "boolean"
      ? raw.hasDefaultAudio
      : Boolean(audioUrl);

  const wordUsageCount = typeof raw.wordUsageCount === "number" ? raw.wordUsageCount : 0;
  const sentenceUsageCount = typeof raw.sentenceUsageCount === "number" ? raw.sentenceUsageCount : 0;
  const conversationUsageCount = typeof raw.conversationUsageCount === "number" ? raw.conversationUsageCount : 0;
  const lessonUsageCount = typeof raw.lessonUsageCount === "number" ? raw.lessonUsageCount : 0;

  const createdBy = optionalString(raw.createdBy, raw.createdById) ?? "Content Admin";
  const toIsoDate = (val: unknown): string => {
    if (typeof val === "string") return val;
    if (val instanceof Date) return val.toISOString();
    if (typeof val === "number") return new Date(val).toISOString();
    return new Date().toISOString();
  };
  const createdAt = toIsoDate(raw.createdAt);
  const updatedAt = toIsoDate(raw.updatedAt);

  return {
    id,
    entityKey,
    arabicText,
    normalizedText,
    meaningBangla,
    meaningEnglish,
    pronunciationBangla,
    pronunciationEnglish,
    hasAudio,
    hasDefaultAudio,
    audioUrl,
    status: normalizeStatus(raw.status),
    wordUsageCount,
    sentenceUsageCount,
    conversationUsageCount,
    lessonUsageCount,
    linkedWords: normalizeLinkedWords(raw.linkedWords),
    linkedSentences: normalizeLinkedSentences(raw.linkedSentences),
    linkedLessons: normalizeLinkedLessons(raw.linkedLessons),
    rejectionReason: typeof raw.rejectionReason === "string" ? raw.rejectionReason : undefined,
    createdBy,
    createdAt,
    updatedAt,
  };
}

export function normalizeArabicEntityList(raw: unknown): ArabicEntityListResponse {
  if (!isRecord(raw)) {
    if (Array.isArray(raw)) {
      return {
        items: raw.map(normalizeArabicEntity),
        meta: { page: 1, limit: 20, total: raw.length, totalPages: 1 },
      };
    }
    return {
      items: [],
      meta: { page: 1, limit: 20, total: 0, totalPages: 1 },
    };
  }

  const items = Array.isArray(raw.items)
    ? raw.items.map((item) => normalizeArabicEntity(item))
    : [];

  const metaRecord = isRecord(raw.meta) ? raw.meta : {};
  const page = typeof metaRecord.page === "number" ? metaRecord.page : 1;
  const limit = typeof metaRecord.limit === "number" ? metaRecord.limit : 20;
  const total = typeof metaRecord.total === "number" ? metaRecord.total : items.length;
  const totalPages =
    typeof metaRecord.totalPages === "number"
      ? metaRecord.totalPages
      : Math.max(1, Math.ceil(total / limit));

  return {
    items,
    meta: {
      page,
      limit,
      total,
      totalPages,
    },
  };
}
