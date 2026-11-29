import { CanActivate, ExecutionContext, Injectable } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { Role } from '@prisma/client';
import { AppError, Errors } from '../common/errors';
import { AppRequest, IS_PUBLIC, MIN_ROLE, ROLE_RANK } from '../common/auth-context';
import { SessionCacheService } from './session-cache.service';
import { TokenService } from './token.service';

@Injectable()
export class AuthGuard implements CanActivate {
  constructor(
    private readonly reflector: Reflector,
    private readonly tokens: TokenService,
    private readonly sessions: SessionCacheService,
  ) {}

  async canActivate(ctx: ExecutionContext): Promise<boolean> {
    const targets = [ctx.getHandler(), ctx.getClass()];
    if (this.reflector.getAllAndOverride<boolean>(IS_PUBLIC, targets)) return true;

    const req = ctx.switchToHttp().getRequest<AppRequest>();
    const h = req.headers.authorization;
    if (!h?.startsWith('Bearer ')) throw Errors.unauthenticated();
    const claims = await this.tokens.verify(h.slice(7));
    const s = await this.sessions.get(claims.sid);
    if (!s || s.uid !== claims.sub) throw new AppError(401, 'SESSION_REVOKED', 'Phiên đăng nhập đã kết thúc');
    if (s.ver !== claims.ver) throw new AppError(401, 'TOKEN_STALE', 'Quyền của bạn đã thay đổi. Vui lòng tải lại');

    req.user = { id: claims.sub, sid: claims.sid, role: s.role };
    void this.sessions.touch(claims.sid, claims.sub);

    const min = this.reflector.getAllAndOverride<Role | undefined>(MIN_ROLE, targets);
    if (min && ROLE_RANK[s.role] < ROLE_RANK[min]) throw Errors.forbidden();
    return true;
  }
}
