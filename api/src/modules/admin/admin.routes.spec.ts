import type { Server } from 'node:http';
import type { AddressInfo } from 'node:net';
import {
  afterAll,
  beforeAll,
  beforeEach,
  describe,
  expect,
  it,
  vi,
} from 'vitest';
import { createApp } from '../../app.js';
import { Role, UserStatus } from '../../database/drizzle/enums.js';
import { SessionRepository } from '../auth/session.repository.js';
import { TokenService } from '../auth/token.service.js';
import { UserService } from '../users/user.service.js';
import type { User } from '../users/user.repository.js';
import { AdminService } from './admin.service.js';

describe('Admin routes authorization', () => {
  let server: Server;
  let baseUrl: string;
  let adminToken: string;
  let contentManagerToken: string;

  const adminUser: User = {
    id: 'admin-user-1',
    fullName: 'Admin User',
    email: 'admin@example.test',
    passwordHash: null,
    emailVerified: true,
    emailVerifiedAt: new Date(),
    role: Role.ADMIN,
    status: UserStatus.ACTIVE,
    createdAt: new Date(),
    updatedAt: new Date(),
  };
  const contentManager: User = {
    ...adminUser,
    id: 'content-manager-1',
    email: 'manager@example.test',
    role: Role.CONTENT_MANAGER,
  };

  beforeAll(async () => {
    const app = createApp();
    await new Promise<void>((resolve) => {
      server = app.listen(0, '127.0.0.1', () => {
        const address = server.address() as AddressInfo;
        baseUrl = `http://127.0.0.1:${address.port}/api/v1/admin`;
        resolve();
      });
    });
    adminToken = TokenService.generateAccessToken(
      adminUser.id,
      'admin-session',
    ).token;
    contentManagerToken = TokenService.generateAccessToken(
      contentManager.id,
      'manager-session',
    ).token;
  });

  afterAll(async () => {
    await new Promise<void>((resolve) => server.close(() => resolve()));
  });

  beforeEach(() => {
    vi.restoreAllMocks();
    vi.spyOn(UserService, 'findById').mockImplementation(async (id) => {
      if (id === adminUser.id) return adminUser;
      if (id === contentManager.id) return contentManager;
      return null;
    });
    vi.spyOn(SessionRepository, 'findById').mockImplementation(async (id) => {
      const userId =
        id === 'admin-session'
          ? adminUser.id
          : id === 'manager-session'
            ? contentManager.id
            : adminUser.id;
      return {
        id,
        userId,
        deviceId: 'test-device',
        userAgent: 'Vitest',
        ipAddress: null,
        isActive: true,
        createdAt: new Date(),
        expiresAt: new Date(Date.now() + 60_000),
        revokedAt: null,
      };
    });
  });

  it('lets Content Managers read the dashboard summary', async () => {
    vi.spyOn(AdminService, 'dashboard').mockResolvedValue({
      content: {
        total: 0,
        inReview: 0,
        byType: {
          courses: 0,
          sections: 0,
          lessons: 0,
          arabicEntities: 0,
          words: 0,
          sentences: 0,
          conversations: 0,
        },
      },
      users: { total: 0, active: 0, suspended: 0 },
      reviewQueue: [],
      recentUpdates: [],
    });

    const response = await fetch(`${baseUrl}/dashboard`, {
      headers: { Authorization: `Bearer ${contentManagerToken}` },
    });

    expect(response.status).toBe(200);
    expect((await response.json()).success).toBe(true);
  });

  it('denies Content Managers access to user records and mutations', async () => {
    const listSpy = vi.spyOn(AdminService, 'listUsers');
    const statusSpy = vi.spyOn(AdminService, 'updateUserStatus');

    const listResponse = await fetch(`${baseUrl}/users`, {
      headers: { Authorization: `Bearer ${contentManagerToken}` },
    });
    const updateResponse = await fetch(`${baseUrl}/users/target/status`, {
      method: 'PATCH',
      headers: {
        Authorization: `Bearer ${contentManagerToken}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ status: UserStatus.SUSPENDED }),
    });

    expect(listResponse.status).toBe(403);
    expect(updateResponse.status).toBe(403);
    expect(listSpy).not.toHaveBeenCalled();
    expect(statusSpy).not.toHaveBeenCalled();
  });

  it('validates pagination before listing users', async () => {
    const listSpy = vi.spyOn(AdminService, 'listUsers');
    const response = await fetch(`${baseUrl}/users?limit=999`, {
      headers: { Authorization: `Bearer ${adminToken}` },
    });

    expect(response.status).toBe(400);
    expect(listSpy).not.toHaveBeenCalled();
  });

  it('lets Admins read safe, paginated user summaries', async () => {
    vi.spyOn(AdminService, 'listUsers').mockResolvedValue({
      items: [
        {
          id: 'learner-1',
          fullName: 'Learner One',
          email: 'learner@example.test',
          role: Role.USER,
          status: UserStatus.ACTIVE,
          emailVerified: true,
          createdAt: new Date(),
          updatedAt: new Date(),
        },
      ],
      meta: { page: 1, limit: 20, total: 1, totalPages: 1 },
    });

    const response = await fetch(`${baseUrl}/users`, {
      headers: { Authorization: `Bearer ${adminToken}` },
    });
    const body = await response.json();

    expect(response.status).toBe(200);
    expect(body.data.items[0].email).toBe('learner@example.test');
    expect(body.data.items[0]).not.toHaveProperty('passwordHash');
  });
});
