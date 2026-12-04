// Protects routes by requiring a valid access token in the
// Authorization header ("Bearer <token>").
import { NextFunction, Request, Response } from "express";
import { UnauthorizedError } from "../errors/app-error.js";

import { asyncHandler } from "../http/async-handler.js";
import { TokenService } from "../../modules/auth/token.service.js";
import { UserService } from "../../modules/users/user.service.js";
import { SessionRepository } from "../../modules/auth/session.repository.js";
import { UserStatus } from "../../database/drizzle/enums.js";

const optionalAuthenticationFailures = new WeakMap<Request, UnauthorizedError>();

function accessTokenFromRequest(req: Request): string | undefined {
  if (req.cookies?.accessToken) return req.cookies.accessToken;
  const authHeader = req.headers.authorization;
  return authHeader?.startsWith("Bearer ")
    ? authHeader.slice("Bearer ".length)
    : undefined;
}

async function populateRequestAuth(req: Request): Promise<void> {
  const token = accessTokenFromRequest(req);
  if (!token) {
    throw new UnauthorizedError("Authentication credentials missing");
  }

  let payload: ReturnType<typeof TokenService.verifyAccessToken>;
  try {
    payload = TokenService.verifyAccessToken(token);
  } catch {
    throw new UnauthorizedError("Access token is invalid or expired");
  }
  if (payload.type !== "access") {
    throw new UnauthorizedError("Invalid token type");
  }

  let user: Awaited<ReturnType<typeof UserService.findById>>;
  let session: Awaited<ReturnType<typeof SessionRepository.findById>>;
  try {
    [user, session] = await Promise.all([
      UserService.findById(payload.sub),
      SessionRepository.findById(payload.sessionId),
    ]);
  } catch {
    throw new UnauthorizedError("Access token is invalid or expired");
  }
  if (!user || user.status !== UserStatus.ACTIVE) {
    throw new UnauthorizedError("Account is unavailable");
  }

  if (
    !session ||
    session.userId !== user.id ||
    !session.isActive ||
    session.revokedAt ||
    session.expiresAt <= new Date()
  ) {
    throw new UnauthorizedError("Session is invalid or expired");
  }

  req.auth = {
    userId: user.id,
    sessionId: payload.sessionId,
    jwtId: payload.jwtId,
    role: user.role,
  };
}

export const optionalAuthenticate = asyncHandler(
  async (req: Request, _res: Response, next: NextFunction) => {
    if (!accessTokenFromRequest(req)) return next();

    try {
      await populateRequestAuth(req);
    } catch (error) {
      if (!(error instanceof UnauthorizedError)) throw error;
      optionalAuthenticationFailures.set(req, error);
    }

    next();
  },
);

export const authenticate = asyncHandler(
  async (req: Request, _res: Response, next: NextFunction) => {
    if (!req.auth) {
      const previousFailure = optionalAuthenticationFailures.get(req);
      if (previousFailure) throw previousFailure;
      await populateRequestAuth(req);
    }
    next();
  },
);
