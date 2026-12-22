// MCP server over stdio, for Claude Desktop / Cursor / MCP Inspector.
// Run: npm run mcp   (needs DATABASE_URL; see README for a client config snippet)
import { StdioServerTransport } from '@modelcontextprotocol/sdk/server/stdio.js';
import { buildMcpServer } from '../src/mcp/mcp-server.js';

const server = buildMcpServer();
await server.connect(new StdioServerTransport());
// stdout is the protocol channel; log to stderr only.
console.error('etihad-one-inbox MCP server running on stdio');
