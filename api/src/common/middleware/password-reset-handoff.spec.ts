import { describe, expect, it } from 'vitest';
import { isValidPasswordResetHandoffSecret } from './password-reset-handoff.js';

describe('password reset handoff credentials', () => {
  it('accepts only a matching configured secret', () => {
    expect(
      isValidPasswordResetHandoffSecret('a'.repeat(32), 'a'.repeat(32)),
    ).toBe(true);
    expect(
      isValidPasswordResetHandoffSecret('b'.repeat(32), 'a'.repeat(32)),
    ).toBe(false);
    expect(isValidPasswordResetHandoffSecret(undefined, 'a'.repeat(32))).toBe(
      false,
    );
    expect(isValidPasswordResetHandoffSecret('a'.repeat(32), undefined)).toBe(
      false,
    );
  });
});
