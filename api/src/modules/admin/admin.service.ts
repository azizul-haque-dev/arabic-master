import {
  BadRequestError,
  NotFoundError,
} from '../../common/errors/app-error.js';
import { paginated } from '../../common/http/response.js';
import { ContentStatus } from '../../database/drizzle/enums.js';
import { SessionService } from '../auth/session.service.js';
import { AdminRepository } from './admin.repository.js';
import type {
  ListAdminUsersQuery,
  UpdateAdminUserRoleInput,
  UpdateAdminUserStatusInput,
} from './admin.schemas.js';

const DASHBOARD_ITEM_LIMIT = 8;

export const AdminService = {
  async dashboard() {
    const [content, users, reviewQueue, recentUpdates] = await Promise.all([
      AdminRepository.dashboardContentSummary(),
      AdminRepository.dashboardUserSummary(),
      AdminRepository.dashboardContentItems(ContentStatus.IN_REVIEW),
      AdminRepository.dashboardContentItems(),
    ]);
    return {
      content,
      users,
      reviewQueue: reviewQueue
        .sort((a, b) => b.updatedAt.getTime() - a.updatedAt.getTime())
        .slice(0, DASHBOARD_ITEM_LIMIT),
      recentUpdates: recentUpdates
        .sort((a, b) => b.updatedAt.getTime() - a.updatedAt.getTime())
        .slice(0, DASHBOARD_ITEM_LIMIT),
    };
  },

  async listUsers(query: ListAdminUsersQuery) {
    const { items, total } = await AdminRepository.listUsers(query);
    return paginated(items, query.page, query.limit, total);
  },

  async getUser(userId: string) {
    const user = await AdminRepository.findUser(userId);
    if (!user) throw new NotFoundError('User not found');
    return user;
  },

  async getUserSessions(userId: string, currentSessionId: string) {
    await this.getUser(userId);
    const sessions = await AdminRepository.listUserSessions(userId);
    return sessions.map((session) => ({
      ...session,
      isCurrent: session.id === currentSessionId,
    }));
  },

  async updateUserStatus(
    actorId: string,
    userId: string,
    input: UpdateAdminUserStatusInput,
  ) {
    if (actorId === userId) {
      throw new BadRequestError('You cannot change your own account status.');
    }
    const result = await AdminRepository.updateUserStatus(userId, input.status);
    if (!result) throw new NotFoundError('User not found');
    await Promise.all(
      result.revokedSessionIds.map(SessionService.cacheRevoked),
    );
    return result.user;
  },

  async updateUserRole(
    actorId: string,
    userId: string,
    input: UpdateAdminUserRoleInput,
  ) {
    if (actorId === userId) {
      throw new BadRequestError('You cannot change your own account role.');
    }
    const result = await AdminRepository.updateUserRole(userId, input.role);
    if (!result) throw new NotFoundError('User not found');
    return result.user;
  },

  async revokeUserSession(
    actorId: string,
    currentSessionId: string,
    userId: string,
    sessionId: string,
  ) {
    if (actorId === userId && currentSessionId === sessionId) {
      throw new BadRequestError(
        'You cannot revoke the session used for this request.',
      );
    }
    await this.getUser(userId);
    const session = await AdminRepository.findUserSession(userId, sessionId);
    if (!session) throw new NotFoundError('Session not found');
    await SessionService.revokeSession(sessionId);
    return { revoked: true };
  },
};
