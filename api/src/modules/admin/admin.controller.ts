import type { Request, Response } from 'express';
import { ok } from '../../common/http/response.js';
import { bodyOf, paramsOf, queryOf } from '../../common/middleware/validate.js';
import { AdminService } from './admin.service.js';
import type {
  UpdateAdminUserRoleInput,
  UpdateAdminUserStatusInput,
  ListAdminUsersQuery,
} from './admin.schemas.js';

const userId = (req: Request) => paramsOf<{ userId: string }>(req).userId;

export const AdminController = {
  dashboard: async (_req: Request, res: Response) =>
    ok(res, await AdminService.dashboard()),
  listUsers: async (req: Request, res: Response) =>
    ok(res, await AdminService.listUsers(queryOf<ListAdminUsersQuery>(req))),
  getUser: async (req: Request, res: Response) =>
    ok(res, await AdminService.getUser(userId(req))),
  updateUserStatus: async (req: Request, res: Response) =>
    ok(
      res,
      await AdminService.updateUserStatus(
        req.auth!.userId,
        userId(req),
        bodyOf<UpdateAdminUserStatusInput>(req),
      ),
    ),
  updateUserRole: async (req: Request, res: Response) =>
    ok(
      res,
      await AdminService.updateUserRole(
        req.auth!.userId,
        userId(req),
        bodyOf<UpdateAdminUserRoleInput>(req),
      ),
    ),
  listUserSessions: async (req: Request, res: Response) =>
    ok(
      res,
      await AdminService.getUserSessions(userId(req), req.auth!.sessionId),
    ),
  revokeUserSession: async (req: Request, res: Response) =>
    ok(
      res,
      await AdminService.revokeUserSession(
        req.auth!.userId,
        req.auth!.sessionId,
        userId(req),
        paramsOf<{ userId: string; sessionId: string }>(req).sessionId,
      ),
    ),
};
