import { Controller, Get, Module } from '@nestjs/common';
import { APP_GUARD } from '@nestjs/core';
import { AuthGuard, Public } from './auth/auth.js';
import { AuthController } from './auth/auth.controller.js';
import { InboxController } from './inbox/inbox.controller.js';
import { InboxService } from './inbox/inbox.service.js';
import { McpController } from './mcp/mcp.controller.js';

@Controller()
class HealthController {
  @Public()
  @Get('health')
  health() {
    return { ok: true };
  }
}

@Module({
  controllers: [HealthController, AuthController, InboxController, McpController],
  providers: [InboxService, { provide: APP_GUARD, useClass: AuthGuard }],
})
export class AppModule {}
