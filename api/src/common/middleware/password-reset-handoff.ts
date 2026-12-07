import { timingSafeEqual } from 'node:crypto';
import type { RequestHandler } from 'express';
import {
  ServiceUnavailableError,
  UnauthorizedError,
} from '../errors/app-error.js';
import { env } from '../../config/env.js';

export function isValidPasswordResetHandoffSecret(
  provided: string | undefined,
  expected: string | undefined,
): boolean {
  if (!provided || !expected) return false;

  const providedBuffer = Buffer.from(provided);
  const expectedBuffer = Buffer.from(expected);
  return (
    providedBuffer.length === expectedBuffer.length &&
    timingSafeEqual(providedBuffer, expectedBuffer)
  );
}

export const requirePasswordResetHandoff: RequestHandler = (
  req,
  _res,
  next,
) => {
  const expected = env.PASSWORD_RESET_HANDOFF_SECRET;
  if (!expected) {
    return next(
      new ServiceUnavailableError(
        'Password reset token handoff is not configured',
      ),
    );
  }

  if (
    !isValidPasswordResetHandoffSecret(
      req.get('x-password-reset-handoff'),
      expected,
    )
  ) {
    return next(new UnauthorizedError('Invalid service credentials'));
  }

  next();
};
