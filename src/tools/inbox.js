import { db } from '../storage/database.js';
import { InboxItem } from '../models/inbox.js';
import { Queries } from '../storage/queries.js';

export const inboxTools = [
  {
    name: 'inbox',
    description: 'Capture anything quickly into the GTD inbox - thoughts, tasks, ideas, etc.',
    inputSchema: {
      type: 'object',
      properties: {
        content: {
          type: 'string',
          description: 'The content to capture in the inbox'
        }
      },
      required: ['content']
    }
  },
  {
    name: 'list_inbox',
    description: 'List all unprocessed items in the inbox',
    inputSchema: {
      type: 'object',
      properties: {}
    }
  }
];

export async function handleInboxTool(name, args) {
  switch (name) {
    case 'inbox':
      return await captureInboxItem(args.content);
    case 'list_inbox':
      return await listInboxItems();
    default:
      throw new Error(`Unknown inbox tool: ${name}`);
  }
}

async function captureInboxItem(content) {
  const item = new InboxItem(content);
  await db.addInboxItem(item);
  
  return {
    content: [
      {
        type: 'text',
        text: `✅ Captured to inbox: "${content}"\nID: ${item.id}`
      }
    ]
  };
}

async function listInboxItems() {
  const items = await Queries.getUnprocessedInboxItems();
  
  if (items.length === 0) {
    return {
      content: [
        {
          type: 'text',
          text: '📥 Inbox is empty - all items processed!'
        }
      ]
    };
  }

  const itemsList = items
    .sort((a, b) => b.created - a.created)
    .map(item => `• ${item.content} (${item.id.slice(0, 8)})`)
    .join('\n');

  return {
    content: [
      {
        type: 'text',
        text: `📥 Inbox (${items.length} unprocessed items):\n\n${itemsList}`
      }
    ]
  };
}