import rateLimit from 'express-rate-limit';
import type { Request } from 'express';
import { Role } from '../../database/drizzle/enums.js';

const base = {
  windowMs: 60_000,
  standardHeaders: true,
  legacyHeaders: false,
  validate: {
    xForwardedForHeader: false,
    trustProxy: false,
  },
} as const;

export const globalLimitForRole = (role?: Role) =>
  role === Role.ADMIN ? 200 : 100;

export const globalLimitForRequest = (req: Pick<Request, 'auth'>) =>
  globalLimitForRole(req.auth?.role);

export const globalLimiter = rateLimit({
  ...base,
  limit: globalLimitForRequest,
});
export const limit = (max: number) => rateLimit({ ...base, limit: max });
