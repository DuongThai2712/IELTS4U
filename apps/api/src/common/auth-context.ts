import { createParamDecorator, ExecutionContext, SetMetadata } from '@nestjs/common';
import { Role } from '@prisma/client';
import type { Request } from 'express';

export interface AuthUser {
  id: string;
  sid: string;
  role: Role;
}

export type AppRequest = Request & { user?: AuthUser; id?: string };

export const IS_PUBLIC = 'isPublic';
/** Endpoint cho khách (G). Mặc định mọi endpoint yêu cầu đăng nhập (U). */
export const Public = () => SetMetadata(IS_PUBLIC, true);

export const MIN_ROLE = 'minRole';
export const ROLE_RANK: Record<Role, number> = { USER: 0, CONTRIBUTOR: 1, MODERATOR: 2, ADMIN: 3 };
/** Yêu cầu vai trò tối thiểu: C, M, A trong docs/02 mục 2. */
export const MinRole = (role: Role) => SetMetadata(MIN_ROLE, role);

export const CurrentUser = createParamDecorator((_: unknown, ctx: ExecutionContext): AuthUser => {
  return ctx.switchToHttp().getRequest<AppRequest>().user as AuthUser;
});

export const ClientIp = createParamDecorator((_: unknown, ctx: ExecutionContext): string => {
  const req = ctx.switchToHttp().getRequest<AppRequest>();
  return req.ip ?? '0.0.0.0';
});
