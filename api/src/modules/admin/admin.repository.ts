import { and, asc, count, desc, eq, ilike, or } from 'drizzle-orm';
import { ConflictError } from '../../common/errors/app-error.js';
import { escapeLike } from '../../common/utils/escape-like.util.js';
import { withTransaction, db, type Executor } from '../../database/db.js';
import * as schema from '../../database/drizzle/schema.js';
import {
  ContentStatus,
  Role,
  UserStatus,
} from '../../database/drizzle/enums.js';
import { SessionRepository } from '../auth/session.repository.js';
import type { ListAdminUsersQuery } from './admin.schemas.js';

const USER_SUMMARY_FIELDS = {
  id: schema.user.id,
  fullName: schema.user.fullName,
  email: schema.user.email,
  role: schema.user.role,
  status: schema.user.status,
  emailVerified: schema.user.emailVerified,
  createdAt: schema.user.createdAt,
  updatedAt: schema.user.updatedAt,
} as const;

const SESSION_FIELDS = {
  id: schema.session.id,
  deviceId: schema.session.deviceId,
  userAgent: schema.session.userAgent,
  ipAddress: schema.session.ipAddress,
  isActive: schema.session.isActive,
  createdAt: schema.session.createdAt,
  expiresAt: schema.session.expiresAt,
  revokedAt: schema.session.revokedAt,
} as const;

export const AdminRepository = {
  async dashboardUserSummary(ex: Executor = db) {
    const rows = await ex
      .select({ status: schema.user.status, total: count() })
      .from(schema.user)
      .groupBy(schema.user.status);
    const totals = { ACTIVE: 0, SUSPENDED: 0 };
    for (const row of rows) totals[row.status] = Number(row.total);
    return {
      total: totals.ACTIVE + totals.SUSPENDED,
      active: totals.ACTIVE,
      suspended: totals.SUSPENDED,
    };
  },

  async dashboardContentSummary() {
    const [
      courses,
      sections,
      lessons,
      arabicEntities,
      words,
      sentences,
      conversations,
    ] = await Promise.all([
      db
        .select({ status: schema.course.status, total: count() })
        .from(schema.course)
        .groupBy(schema.course.status),
      db
        .select({ status: schema.section.status, total: count() })
        .from(schema.section)
        .groupBy(schema.section.status),
      db
        .select({ status: schema.lesson.status, total: count() })
        .from(schema.lesson)
        .groupBy(schema.lesson.status),
      db
        .select({ status: schema.arabicEntity.status, total: count() })
        .from(schema.arabicEntity)
        .groupBy(schema.arabicEntity.status),
      db
        .select({ status: schema.word.status, total: count() })
        .from(schema.word)
        .groupBy(schema.word.status),
      db
        .select({ status: schema.sentence.status, total: count() })
        .from(schema.sentence)
        .groupBy(schema.sentence.status),
      db
        .select({ status: schema.conversation.status, total: count() })
        .from(schema.conversation)
        .groupBy(schema.conversation.status),
    ]);

    const totalFor = (rows: { status: string; total: number }[]) =>
      rows.reduce((sum, row) => sum + Number(row.total), 0);
    const inReviewFor = (rows: { status: string; total: number }[]) =>
      Number(
        rows.find((row) => row.status === ContentStatus.IN_REVIEW)?.total ?? 0,
      );
    const byType = {
      courses: totalFor(courses),
      sections: totalFor(sections),
      lessons: totalFor(lessons),
      arabicEntities: totalFor(arabicEntities),
      words: totalFor(words),
      sentences: totalFor(sentences),
      conversations: totalFor(conversations),
    };
    const reviewCounts = [
      courses,
      sections,
      lessons,
      arabicEntities,
      words,
      sentences,
      conversations,
    ];

    return {
      total: Object.values(byType).reduce((sum, value) => sum + value, 0),
      inReview: reviewCounts.reduce((sum, rows) => sum + inReviewFor(rows), 0),
      byType,
    };
  },

  async dashboardContentItems(
    status?: (typeof ContentStatus)[keyof typeof ContentStatus],
  ) {
    const [
      courses,
      sections,
      lessons,
      entities,
      words,
      sentences,
      conversations,
    ] = await Promise.all([
      db
        .select({
          id: schema.course.id,
          key: schema.course.courseKey,
          title: schema.course.title,
          status: schema.course.status,
          updatedAt: schema.course.updatedAt,
        })
        .from(schema.course)
        .where(status ? eq(schema.course.status, status) : undefined)
        .orderBy(desc(schema.course.updatedAt))
        .limit(10),
      db
        .select({
          id: schema.section.id,
          key: schema.section.sectionKey,
          title: schema.section.title,
          status: schema.section.status,
          updatedAt: schema.section.updatedAt,
        })
        .from(schema.section)
        .where(status ? eq(schema.section.status, status) : undefined)
        .orderBy(desc(schema.section.updatedAt))
        .limit(10),
      db
        .select({
          id: schema.lesson.id,
          key: schema.lesson.lessonKey,
          title: schema.lesson.title,
          status: schema.lesson.status,
          updatedAt: schema.lesson.updatedAt,
        })
        .from(schema.lesson)
        .where(status ? eq(schema.lesson.status, status) : undefined)
        .orderBy(desc(schema.lesson.updatedAt))
        .limit(10),
      db
        .select({
          id: schema.arabicEntity.id,
          key: schema.arabicEntity.entityKey,
          title: schema.arabicEntity.arabicText,
          status: schema.arabicEntity.status,
          updatedAt: schema.arabicEntity.updatedAt,
        })
        .from(schema.arabicEntity)
        .where(status ? eq(schema.arabicEntity.status, status) : undefined)
        .orderBy(desc(schema.arabicEntity.updatedAt))
        .limit(10),
      db
        .select({
          id: schema.word.id,
          key: schema.word.wordKey,
          title: schema.arabicEntity.arabicText,
          status: schema.word.status,
          updatedAt: schema.word.updatedAt,
        })
        .from(schema.word)
        .innerJoin(
          schema.arabicEntity,
          eq(schema.arabicEntity.id, schema.word.entityId),
        )
        .where(status ? eq(schema.word.status, status) : undefined)
        .orderBy(desc(schema.word.updatedAt))
        .limit(10),
      db
        .select({
          id: schema.sentence.id,
          key: schema.sentence.sentenceKey,
          title: schema.arabicEntity.arabicText,
          status: schema.sentence.status,
          updatedAt: schema.sentence.updatedAt,
        })
        .from(schema.sentence)
        .innerJoin(
          schema.arabicEntity,
          eq(schema.arabicEntity.id, schema.sentence.entityId),
        )
        .where(status ? eq(schema.sentence.status, status) : undefined)
        .orderBy(desc(schema.sentence.updatedAt))
        .limit(10),
      db
        .select({
          id: schema.conversation.id,
          key: schema.conversation.conversationKey,
          title: schema.conversation.title,
          status: schema.conversation.status,
          updatedAt: schema.conversation.updatedAt,
        })
        .from(schema.conversation)
        .where(status ? eq(schema.conversation.status, status) : undefined)
        .orderBy(desc(schema.conversation.updatedAt))
        .limit(10),
    ]);

    return [
      ...courses.map((item) => ({
        ...item,
        type: 'Course',
        href: `/admin/courses/${encodeURIComponent(item.id)}`,
      })),
      ...sections.map((item) => ({
        ...item,
        type: 'Section',
        href: `/admin/sections/${encodeURIComponent(item.id)}`,
      })),
      ...lessons.map((item) => ({
        ...item,
        type: 'Lesson',
        href: `/admin/lessons/${encodeURIComponent(item.id)}`,
      })),
      ...entities.map((item) => ({
        ...item,
        type: 'Arabic entity',
        href: `/admin/arabic-entities/${encodeURIComponent(item.id)}`,
      })),
      ...words.map((item) => ({
        ...item,
        type: 'Word',
        href: `/admin/words/${encodeURIComponent(item.id)}`,
      })),
      ...sentences.map((item) => ({
        ...item,
        type: 'Sentence',
        href: `/admin/sentences/${encodeURIComponent(item.id)}`,
      })),
      ...conversations.map((item) => ({
        ...item,
        type: 'Conversation',
        href: `/admin/conversations/${encodeURIComponent(item.id)}`,
      })),
    ];
  },

  async listUsers(query: ListAdminUsersQuery, ex: Executor = db) {
    const filters = [];
    if (query.role) filters.push(eq(schema.user.role, query.role));
    if (query.status) filters.push(eq(schema.user.status, query.status));
    if (query.search) {
      const pattern = `%${escapeLike(query.search)}%`;
      filters.push(
        or(
          ilike(schema.user.fullName, pattern),
          ilike(schema.user.email, pattern),
        )!,
      );
    }
    const where = filters.length ? and(...filters) : undefined;
    const [totalRows, items] = await Promise.all([
      ex.select({ total: count() }).from(schema.user).where(where),
      ex
        .select(USER_SUMMARY_FIELDS)
        .from(schema.user)
        .where(where)
        .orderBy(desc(schema.user.createdAt), desc(schema.user.id))
        .limit(query.limit)
        .offset((query.page - 1) * query.limit),
    ]);
    return { items, total: Number(totalRows[0]?.total ?? 0) };
  },

  async findUser(userId: string, ex: Executor = db) {
    const [user] = await ex
      .select(USER_SUMMARY_FIELDS)
      .from(schema.user)
      .where(eq(schema.user.id, userId))
      .limit(1);
    return user ?? null;
  },

  async listUserSessions(userId: string, ex: Executor = db) {
    return ex
      .select(SESSION_FIELDS)
      .from(schema.session)
      .where(eq(schema.session.userId, userId))
      .orderBy(desc(schema.session.createdAt), desc(schema.session.id))
      .limit(50);
  },

  async findUserSession(userId: string, sessionId: string, ex: Executor = db) {
    const [session] = await ex
      .select(SESSION_FIELDS)
      .from(schema.session)
      .where(
        and(
          eq(schema.session.userId, userId),
          eq(schema.session.id, sessionId),
        ),
      )
      .limit(1);
    return session ?? null;
  },

  async updateUserStatus(
    userId: string,
    status: (typeof UserStatus)[keyof typeof UserStatus],
  ) {
    return withTransaction(async (tx) => {
      const activeAdmins = await tx
        .select({ id: schema.user.id })
        .from(schema.user)
        .where(
          and(
            eq(schema.user.role, Role.ADMIN),
            eq(schema.user.status, UserStatus.ACTIVE),
          ),
        )
        .orderBy(asc(schema.user.id))
        .for('update');
      const [target] = await tx
        .select({
          id: schema.user.id,
          role: schema.user.role,
          status: schema.user.status,
        })
        .from(schema.user)
        .where(eq(schema.user.id, userId))
        .for('update')
        .limit(1);
      if (!target) return null;
      if (
        target.role === Role.ADMIN &&
        target.status === UserStatus.ACTIVE &&
        status === UserStatus.SUSPENDED &&
        activeAdmins.length <= 1
      ) {
        throw new ConflictError('The last active admin cannot be suspended.');
      }

      const [user] = await tx
        .update(schema.user)
        .set({ status, updatedAt: new Date() })
        .where(eq(schema.user.id, userId))
        .returning(USER_SUMMARY_FIELDS);
      if (status !== UserStatus.SUSPENDED)
        return { user, revokedSessionIds: [] };

      const revokedSessionIds = await SessionRepository.findOpenIdsByUser(
        userId,
        tx,
      );
      await SessionRepository.revokeAllForUser(userId, tx);
      await SessionRepository.revokeRefreshBySessions(revokedSessionIds, tx);
      return { user, revokedSessionIds };
    });
  },

  async updateUserRole(userId: string, role: (typeof Role)[keyof typeof Role]) {
    return withTransaction(async (tx) => {
      const activeAdmins = await tx
        .select({ id: schema.user.id })
        .from(schema.user)
        .where(
          and(
            eq(schema.user.role, Role.ADMIN),
            eq(schema.user.status, UserStatus.ACTIVE),
          ),
        )
        .orderBy(asc(schema.user.id))
        .for('update');
      const [target] = await tx
        .select({
          id: schema.user.id,
          role: schema.user.role,
          status: schema.user.status,
        })
        .from(schema.user)
        .where(eq(schema.user.id, userId))
        .for('update')
        .limit(1);
      if (!target) return null;
      if (
        target.role === Role.ADMIN &&
        target.status === UserStatus.ACTIVE &&
        role !== Role.ADMIN &&
        activeAdmins.length <= 1
      ) {
        throw new ConflictError('The last active admin cannot be demoted.');
      }

      const [user] = await tx
        .update(schema.user)
        .set({ role, updatedAt: new Date() })
        .where(eq(schema.user.id, userId))
        .returning(USER_SUMMARY_FIELDS);
      return { user };
    });
  },
};
