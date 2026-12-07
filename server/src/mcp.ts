import 'dotenv/config';
import { StdioServerTransport } from '@modelcontextprotocol/sdk/server/stdio.js';
import { createReconMcpServer } from './mcpServer.js';

async function main() {
  const server = createReconMcpServer();
  const transport = new StdioServerTransport();
  await server.connect(transport);
}

main().catch((err) => {
  console.error('Recon MCP server failed:', err);
  process.exit(1);
});
