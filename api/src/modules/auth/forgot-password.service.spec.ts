import { afterEach, describe, expect, it, vi } from 'vitest';
import { AuthRepository } from './auth.repository.js';
import { AuthService } from './auth.service.js';
import { UserService } from '../users/user.service.js';

afterEach(() => {
  vi.restoreAllMocks();
});

describe('AuthService.forgotPassword', () => {
  it('does not create a reset token for unknown accounts', async () => {
    vi.spyOn(UserService, 'findByEmail').mockResolvedValueOnce(null);
    const invalidateSpy = vi.spyOn(AuthRepository, 'invalidateOpenResetTokens');
    const insertSpy = vi.spyOn(AuthRepository, 'insertResetToken');

    await expect(
      AuthService.forgotPassword('unknown@example.com', {
        requestId: 'test-request',
      }),
    ).resolves.toBeNull();

    expect(invalidateSpy).not.toHaveBeenCalled();
    expect(insertSpy).not.toHaveBeenCalled();
  });
});
