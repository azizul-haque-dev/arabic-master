import { beforeEach, describe, expect, it, vi } from 'vitest';
import { BadRequestError } from '../../common/errors/app-error.js';
import { UserStatus } from '../../database/drizzle/enums.js';
import { AdminRepository } from './admin.repository.js';
import { AdminService } from './admin.service.js';

describe('AdminService user safeguards', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
  });

  it('rejects attempts to change the acting administrator status', async () => {
    const updateSpy = vi.spyOn(AdminRepository, 'updateUserStatus');

    await expect(
      AdminService.updateUserStatus('admin-1', 'admin-1', {
        status: UserStatus.SUSPENDED,
      }),
    ).rejects.toBeInstanceOf(BadRequestError);

    expect(updateSpy).not.toHaveBeenCalled();
  });

  it('rejects attempts to change the acting administrator role', async () => {
    const updateSpy = vi.spyOn(AdminRepository, 'updateUserRole');

    await expect(
      AdminService.updateUserRole('admin-1', 'admin-1', { role: 'USER' }),
    ).rejects.toBeInstanceOf(BadRequestError);

    expect(updateSpy).not.toHaveBeenCalled();
  });

  it('prevents an administrator from revoking the session handling the request', async () => {
    const findSessionSpy = vi.spyOn(AdminRepository, 'findUserSession');

    await expect(
      AdminService.revokeUserSession(
        'admin-1',
        'session-1',
        'admin-1',
        'session-1',
      ),
    ).rejects.toBeInstanceOf(BadRequestError);

    expect(findSessionSpy).not.toHaveBeenCalled();
  });
});
