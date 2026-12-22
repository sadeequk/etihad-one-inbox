import {
  CanActivate, ExecutionContext, Injectable, SetMetadata, UnauthorizedException, createParamDecorator,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import jwt from 'jsonwebtoken';
import bcrypt from 'bcryptjs';
import { config } from '../config.js';
import { queryOne } from '../db/db.js';

export interface AuthUser {
  id: number;
  email: string;
  name: string;
  role: 'admin' | 'staff';
  department: string | null;
}

export const IS_PUBLIC = 'isPublic';
export const Public = () => SetMetadata(IS_PUBLIC, true);

export const CurrentUser = createParamDecorator((_: unknown, ctx: ExecutionContext): AuthUser => {
  return ctx.switchToHttp().getRequest().user;
});

/** Staff see and approve only their own department; the front office (admin) sees everything. */
export function canAccessDepartment(user: AuthUser, department: string) {
  return user.role === 'admin' || user.department === department;
}

export async function login(email: string, password: string) {
  const row = await queryOne('SELECT * FROM users WHERE lower(email) = lower($1)', [email.trim()]);
  if (!row || !(await bcrypt.compare(password, row.password_hash))) {
    throw new UnauthorizedException('Wrong email or password');
  }
  const user: AuthUser = { id: row.id, email: row.email, name: row.name, role: row.role, department: row.department };
  const token = jwt.sign(user, config.jwtSecret, { expiresIn: '7d' });
  return { token, user };
}

@Injectable()
export class AuthGuard implements CanActivate {
  constructor(private readonly reflector: Reflector) {}

  canActivate(ctx: ExecutionContext): boolean {
    const isPublic = this.reflector.getAllAndOverride<boolean>(IS_PUBLIC, [ctx.getHandler(), ctx.getClass()]);
    if (isPublic) return true;
    const req = ctx.switchToHttp().getRequest();
    const header: string = req.headers.authorization ?? '';
    // Media URLs are opened by <audio>/<img> tags, which cannot send headers, so allow ?token= too.
    const token = header.startsWith('Bearer ') ? header.slice(7) : (req.query?.token as string | undefined);
    if (!token) throw new UnauthorizedException('Please sign in');
    try {
      const { iat: _i, exp: _e, ...user } = jwt.verify(token, config.jwtSecret) as AuthUser & { iat: number; exp: number };
      req.user = user;
      return true;
    } catch {
      throw new UnauthorizedException('Session expired, please sign in again');
    }
  }
}
