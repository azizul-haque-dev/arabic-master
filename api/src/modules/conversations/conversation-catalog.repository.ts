import { count, desc, eq, ilike } from 'drizzle-orm';
import { v7 as randomUUIDv7 } from 'uuid';
import { generateNextSequentialKey } from '../../common/utils/key-generator.util.js';
import { db, type Executor, type Tx } from '../../database/db.js';
import * as schema from '../../database/drizzle/schema.js';

export const ConversationCatalogRepository = {
  async listTopics(search: string | undefined, ex: Executor = db) {
    const condition = search?.trim()
      ? ilike(schema.conversationTopic.name, `%${search.trim()}%`)
      : undefined;
    return ex
      .select()
      .from(schema.conversationTopic)
      .where(condition)
      .orderBy(desc(schema.conversationTopic.createdAt));
  },

  async findTopicById(id: string, ex: Executor = db) {
    const [row] = await ex
      .select()
      .from(schema.conversationTopic)
      .where(eq(schema.conversationTopic.id, id))
      .limit(1);
    return row ?? null;
  },

  async findTopicByName(name: string, ex: Executor = db) {
    const [row] = await ex
      .select()
      .from(schema.conversationTopic)
      .where(eq(schema.conversationTopic.name, name))
      .limit(1);
    return row ?? null;
  },

  async generateTopicKey(ex: Tx, offset = 0) {
    return generateNextSequentialKey(
      'ConversationTopic',
      'topicKey',
      'TOP-',
      5000,
      ex,
      offset,
    );
  },

  async createTopic(name: string, createdById: string | undefined, tx: Tx) {
    const topicKey = await this.generateTopicKey(tx);
    const [row] = await tx
      .insert(schema.conversationTopic)
      .values({
        id: randomUUIDv7(),
        topicKey,
        name,
        createdById,
      })
      .returning();
    return row;
  },

  async updateTopic(id: string, name: string, ex: Executor = db) {
    const [row] = await ex
      .update(schema.conversationTopic)
      .set({ name, updatedAt: new Date() })
      .where(eq(schema.conversationTopic.id, id))
      .returning();
    return row ?? null;
  },

  async topicUsageCount(id: string, ex: Executor = db) {
    const [row] = await ex
      .select({ total: count() })
      .from(schema.conversation)
      .where(eq(schema.conversation.topicId, id));
    return Number(row?.total ?? 0);
  },

  async deleteTopic(id: string, tx: Tx) {
    await tx
      .delete(schema.conversationTopic)
      .where(eq(schema.conversationTopic.id, id));
  },
};
