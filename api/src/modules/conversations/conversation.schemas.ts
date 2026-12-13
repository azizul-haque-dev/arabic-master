import { z } from 'zod';
import { paginationShape } from '../../common/schemas.js';
import { contentStatusEnum } from '../../database/drizzle/enums.js';

export const MAX_TURNS_PER_CONVERSATION = 100;

export const turnSchema = z.strictObject({
  speaker: z.string().trim().min(1).max(50),
  sentenceId: z.string().min(1),
  voiceRole: z.enum(['A', 'B']).default('A'),
});

export const createConversationSchema = z.strictObject({
  title: z.string().trim().min(1).max(200),
  topic: z.string().trim().min(1).max(100).optional(),
  topicId: z.string().trim().min(1).optional(),
  turns: z.array(turnSchema).max(MAX_TURNS_PER_CONVERSATION).optional(),
});
export const updateConversationSchema = createConversationSchema
  .omit({ turns: true })
  .partial();
export const replaceTurnsSchema = z.strictObject({
  turns: z.array(turnSchema).max(MAX_TURNS_PER_CONVERSATION),
});

export const listConversationQuerySchema = z.strictObject({
  ...paginationShape,
  search: z.string().max(100).optional(),
  status: z.enum(contentStatusEnum.enumValues).optional(),
  topicId: z.string().trim().min(1).optional(),
});

export const conversationCatalogItemSchema = z.strictObject({
  name: z.string().trim().min(1).max(100),
});

export const importConversationSchema = z.strictObject({
  title: z.string().trim().min(1).max(200),
  topicId: z.string().trim().min(1),
  dialogue: z.string().trim().min(1).max(20000),
});

export const conversationCatalogListQuerySchema = z.strictObject({
  search: z.string().trim().max(100).optional(),
});

export type TurnInput = z.infer<typeof turnSchema>;
export type CreateConversationInput = z.infer<typeof createConversationSchema>;
export type UpdateConversationInput = z.infer<typeof updateConversationSchema>;
export type ReplaceTurnsInput = z.infer<typeof replaceTurnsSchema>;
export type ListConversationQuery = z.infer<typeof listConversationQuerySchema>;
export type ConversationCatalogItemInput = z.infer<
  typeof conversationCatalogItemSchema
>;
export type ImportConversationInput = z.infer<typeof importConversationSchema>;
export type ConversationCatalogListQuery = z.infer<
  typeof conversationCatalogListQuerySchema
>;
