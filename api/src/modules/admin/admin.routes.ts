import { Router } from 'express';
import { authenticate } from '../../common/middleware/authenticate.js';
import { authorize } from '../../common/middleware/authorize.js';
import { validate } from '../../common/middleware/validate.js';
import { Role } from '../../database/drizzle/enums.js';
import { AdminController } from './admin.controller.js';
import {
  adminUserParamSchema,
  adminUserSessionParamSchema,
  listAdminUsersQuerySchema,
  updateAdminUserRoleSchema,
  updateAdminUserStatusSchema,
} from './admin.schemas.js';

const adminRoutes = Router();
adminRoutes.use(authenticate);

adminRoutes.get(
  '/dashboard',
  authorize(Role.ADMIN, Role.CONTENT_MANAGER),
  AdminController.dashboard,
);

const adminOnly = authorize(Role.ADMIN);
adminRoutes.get(
  '/users',
  adminOnly,
  validate({ query: listAdminUsersQuerySchema }),
  AdminController.listUsers,
);
adminRoutes.get(
  '/users/:userId',
  adminOnly,
  validate({ params: adminUserParamSchema }),
  AdminController.getUser,
);
adminRoutes.patch(
  '/users/:userId/status',
  adminOnly,
  validate({
    params: adminUserParamSchema,
    body: updateAdminUserStatusSchema,
  }),
  AdminController.updateUserStatus,
);
adminRoutes.patch(
  '/users/:userId/role',
  adminOnly,
  validate({
    params: adminUserParamSchema,
    body: updateAdminUserRoleSchema,
  }),
  AdminController.updateUserRole,
);
adminRoutes.get(
  '/users/:userId/sessions',
  adminOnly,
  validate({ params: adminUserParamSchema }),
  AdminController.listUserSessions,
);
adminRoutes.delete(
  '/users/:userId/sessions/:sessionId',
  adminOnly,
  validate({ params: adminUserSessionParamSchema }),
  AdminController.revokeUserSession,
);

export { adminRoutes };
