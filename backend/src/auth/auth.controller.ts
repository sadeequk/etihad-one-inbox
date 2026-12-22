import { BadRequestException, Body, Controller, Get, Post } from '@nestjs/common';
import { z } from 'zod';
import { CurrentUser, Public, login, type AuthUser } from './auth.js';
import { DEMO_PASSWORD, DEMO_USERS } from '../db/seed.js';

const LoginBody = z.object({ email: z.string().email(), password: z.string().min(1) });

@Controller('auth')
export class AuthController {
  @Public()
  @Post('login')
  async login(@Body() body: unknown) {
    const parsed = LoginBody.safeParse(body);
    if (!parsed.success) throw new BadRequestException('Email and password are required');
    return login(parsed.data.email, parsed.data.password);
  }

  /** The login page lists these so reviewers can try each department with one click. */
  @Public()
  @Get('demo-users')
  demoUsers() {
    return { password: DEMO_PASSWORD, users: DEMO_USERS };
  }

  @Get('me')
  me(@CurrentUser() user: AuthUser) {
    return user;
  }
}
