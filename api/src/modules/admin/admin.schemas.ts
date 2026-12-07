import { z } from 'zod';
import { paginationShape } from '../../common/schemas.js';
import { roleEnum, userStatusEnum } from '../../database/drizzle/enums.js';

export const listAdminUsersQuerySchema = z.strictObject({
  ...paginationShape,
  search: z.string().trim().max(100).optional(),
  role: z.enum(roleEnum.enumValues).optional(),
  status: z.enum(userStatusEnum.enumValues).optional(),
});

export const adminUserParamSchema = z.strictObject({
  userId: z.string().min(1).max(100),
});

export const adminUserSessionParamSchema = z.strictObject({
  userId: z.string().min(1).max(100),
  sessionId: z.string().min(1).max(100),
});

export const updateAdminUserStatusSchema = z.strictObject({
  status: z.enum(userStatusEnum.enumValues),
});

export const updateAdminUserRoleSchema = z.strictObject({
  role: z.enum(roleEnum.enumValues),
});

export type ListAdminUsersQuery = z.infer<typeof listAdminUsersQuerySchema>;
export type UpdateAdminUserStatusInput = z.infer<
  typeof updateAdminUserStatusSchema
>;
export type UpdateAdminUserRoleInput = z.infer<
  typeof updateAdminUserRoleSchema
>;
