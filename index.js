#!/usr/bin/env node

import { GTDServer } from './src/server.js';

async function main() {
  const server = new GTDServer();
  await server.run();
}

main().catch((error) => {
  console.error('Failed to start GTD MCP Server:', error);
  process.exit(1);
});