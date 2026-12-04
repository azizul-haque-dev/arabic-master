import { describe, expect, it } from 'vitest';
import { Role } from '../../database/drizzle/enums.js';
import { globalLimitForRole } from './rate-limit.js';

describe('global rate limit by role', () => {
  it('doubles the limit for admins', () => {
    expect(globalLimitForRole(Role.ADMIN)).toBe(200);
  });

  it.each([Role.USER, Role.CONTENT_MANAGER, undefined])(
    'keeps the existing limit for non-admin role %s',
    (role) => {
      expect(globalLimitForRole(role)).toBe(100);
    },
  );
});
