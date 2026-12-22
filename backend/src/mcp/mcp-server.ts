import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { lookupTools, runLookupTool } from '../tools/lookup-tools.js';

/**
 * The agent's lookup tools as an MCP server, so any MCP client (Claude Desktop, Cursor, another agent)
 * can query plots, owners, dealers, dues and payments. Same code as the agent uses; all read-only.
 */
export function buildMcpServer() {
  const server = new McpServer({ name: 'etihad-one-inbox', version: '1.0.0' });
  for (const tool of lookupTools) {
    server.registerTool(
      tool.name,
      {
        title: tool.name.replace(/_/g, ' '),
        description: tool.description,
        inputSchema: tool.input,
        annotations: { readOnlyHint: true, openWorldHint: false },
      },
      async (args: unknown) => {
        const result = await runLookupTool(tool.name, args);
        return { content: [{ type: 'text' as const, text: JSON.stringify(result, null, 2) }] };
      },
    );
  }
  return server;
}
