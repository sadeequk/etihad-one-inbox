import { Controller, Get, Post, Req, Res, UnauthorizedException } from '@nestjs/common';
import type { Request, Response } from 'express';
import { StreamableHTTPServerTransport } from '@modelcontextprotocol/sdk/server/streamableHttp.js';
import { Public } from '../auth/auth.js';
import { buildMcpServer } from './mcp-server.js';

/**
 * MCP over Streamable HTTP at POST /mcp (stateless: a fresh server per request).
 * If MCP_TOKEN is set, clients must send "Authorization: Bearer <MCP_TOKEN>".
 */
@Controller('mcp')
export class McpController {
  @Public()
  @Post()
  async handle(@Req() req: Request, @Res() res: Response) {
    const expected = process.env.MCP_TOKEN;
    if (expected && req.headers.authorization !== `Bearer ${expected}`) {
      throw new UnauthorizedException('Missing or wrong MCP token');
    }
    const server = buildMcpServer();
    const transport = new StreamableHTTPServerTransport({ sessionIdGenerator: undefined });
    res.on('close', () => {
      void transport.close();
      void server.close();
    });
    await server.connect(transport);
    await transport.handleRequest(req, res, req.body);
  }

  @Public()
  @Get()
  info() {
    return {
      name: 'etihad-one-inbox',
      transport: 'streamable-http',
      usage: 'POST JSON-RPC MCP messages to this URL. For stdio, run `npm run mcp` in backend/.',
    };
  }
}
