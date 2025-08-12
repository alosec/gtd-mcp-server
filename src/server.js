import { Server } from '@modelcontextprotocol/sdk/server/index.js';
import { StdioServerTransport } from '@modelcontextprotocol/sdk/server/stdio.js';
import { CallToolRequestSchema, ListToolsRequestSchema } from '@modelcontextprotocol/sdk/types.js';

import { db } from './storage/database.js';
import { inboxTools, handleInboxTool } from './tools/inbox.js';
import { processTools, handleProcessTool } from './tools/process.js';
import { projectTools, handleProjectTool } from './tools/projects.js';
import { actionTools, handleActionTool } from './tools/actions.js';
import { contextTools, handleContextTool } from './tools/contexts.js';
import { reviewTools, handleReviewTool } from './tools/review.js';

class GTDServer {
  constructor() {
    this.server = new Server(
      {
        name: 'gtd-mcp-server',
        version: '1.0.0',
      },
      {
        capabilities: {
          tools: {},
        },
      }
    );

    this.setupToolHandlers();
    this.setupErrorHandling();
  }

  setupToolHandlers() {
    // Combine all tools
    this.tools = [
      ...inboxTools,
      ...processTools,
      ...projectTools,
      ...actionTools,
      ...contextTools,
      ...reviewTools
    ];

    this.server.setRequestHandler(ListToolsRequestSchema, async () => {
      return {
        tools: this.tools
      };
    });

    this.server.setRequestHandler(CallToolRequestSchema, async (request) => {
      const { name, arguments: args } = request.params;

      try {
        // Route to appropriate handler based on tool name
        if (inboxTools.some(tool => tool.name === name)) {
          return await handleInboxTool(name, args);
        }
        if (processTools.some(tool => tool.name === name)) {
          return await handleProcessTool(name, args);
        }
        if (projectTools.some(tool => tool.name === name)) {
          return await handleProjectTool(name, args);
        }
        if (actionTools.some(tool => tool.name === name)) {
          return await handleActionTool(name, args);
        }
        if (contextTools.some(tool => tool.name === name)) {
          return await handleContextTool(name, args);
        }
        if (reviewTools.some(tool => tool.name === name)) {
          return await handleReviewTool(name, args);
        }

        throw new Error(`Unknown tool: ${name}`);
      } catch (error) {
        return {
          content: [
            {
              type: 'text',
              text: `❌ Error: ${error.message}`
            }
          ],
          isError: true
        };
      }
    });
  }

  setupErrorHandling() {
    this.server.onerror = (error) => {
      console.error('[MCP Error]', error);
    };

    process.on('SIGINT', async () => {
      await this.server.close();
      process.exit(0);
    });
  }

  async run() {
    console.error('🚀 Starting GTD MCP Server...');
    
    try {
      // Initialize database
      await db.init();
      console.error('✅ Database initialized');

      const transport = new StdioServerTransport();
      await this.server.connect(transport);
      console.error('✅ GTD MCP Server is running');
    } catch (error) {
      console.error('❌ Failed to start server:', error);
      process.exit(1);
    }
  }
}

export { GTDServer };