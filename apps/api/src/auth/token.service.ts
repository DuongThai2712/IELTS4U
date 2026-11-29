import { Injectable } from '@nestjs/common';
import { createPrivateKey, createPublicKey, KeyObject } from 'node:crypto';
import { jwtVerify, SignJWT, errors as joseErrors } from 'jose';
import { Role } from '@prisma/client';
import { config } from '../config';
import { AppError } from '../common/errors';

export const ACCESS_TTL_SECONDS = 15 * 60;

export interface AccessClaims {
  sub: string;
  sid: string;
  role: Role;
  ver: number;
}

/** Access token JWT ký EdDSA, sống 15 phút (docs/02 mục 1.2). */
@Injectable()
export class TokenService {
  private readonly priv: KeyObject = createPrivateKey(Buffer.from(config().JWT_PRIVATE_KEY_B64, 'base64'));
  private readonly pub: KeyObject = createPublicKey(Buffer.from(config().JWT_PUBLIC_KEY_B64, 'base64'));

  sign(c: AccessClaims): Promise<string> {
    return new SignJWT({ sid: c.sid, role: c.role, ver: c.ver })
      .setProtectedHeader({ alg: 'EdDSA' })
      .setSubject(c.sub)
      .setIssuedAt()
      .setIssuer('ielts4u')
      .setAudience('ielts4u-web')
      .setExpirationTime(`${ACCESS_TTL_SECONDS}s`)
      .sign(this.priv);
  }

  async verify(token: string): Promise<AccessClaims> {
    try {
      const { payload } = await jwtVerify(token, this.pub, { algorithms: ['EdDSA'], issuer: 'ielts4u', audience: 'ielts4u-web' });
      if (typeof payload.sub !== 'string' || typeof payload.sid !== 'string' || typeof payload.ver !== 'number') throw new Error('claims');
      return { sub: payload.sub, sid: payload.sid as string, role: payload.role as Role, ver: payload.ver as number };
    } catch (e) {
      if (e instanceof joseErrors.JWTExpired) throw new AppError(401, 'TOKEN_EXPIRED', 'Phiên làm việc đã hết hạn');
      throw new AppError(401, 'UNAUTHENTICATED', 'Vui lòng đăng nhập');
    }
  }
}
