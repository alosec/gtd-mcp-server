import { db } from '../storage/database.js';
import { Queries } from '../storage/queries.js';
import { Project } from '../models/project.js';
import { Action } from '../models/action.js';

export const processTools = [
  {
    name: 'process_inbox',
    description: 'Process an inbox item - convert to project, action, or mark as processed',
    inputSchema: {
      type: 'object',
      properties: {
        itemId: {
          type: 'string',
          description: 'ID of the inbox item to process'
        },
        action: {
          type: 'string',
          enum: ['create_project', 'create_action', 'discard'],
          description: 'How to process this item'
        },
        title: {
          type: 'string',
          description: 'Title for the new project or action (required for create_project and create_action)'
        },
        description: {
          type: 'string',
          description: 'Description for the new project (optional)'
        },
        context: {
          type: 'string',
          description: 'Context for the action (e.g., @calls, @computer, @errands) - defaults to @computer'
        },
        projectId: {
          type: 'string',
          description: 'Project ID to associate with the action (optional)'
        }
      },
      required: ['itemId', 'action']
    }
  }
];

export async function handleProcessTool(name, args) {
  switch (name) {
    case 'process_inbox':
      return await processInboxItem(args);
    default:
      throw new Error(`Unknown process tool: ${name}`);
  }
}

async function processInboxItem(args) {
  const { itemId, action, title, description = '', context = '@computer', projectId } = args;
  
  const item = await Queries.getInboxItemById(itemId);
  if (!item) {
    return {
      content: [
        {
          type: 'text',
          text: `❌ Inbox item not found: ${itemId}`
        }
      ]
    };
  }

  let result = '';

  switch (action) {
    case 'create_project':
      if (!title) {
        return {
          content: [
            {
              type: 'text',
              text: '❌ Title is required when creating a project'
            }
          ]
        };
      }
      
      const project = new Project(title, description);
      await db.addProject(project);
      result = `📁 Created project: "${title}" (${project.id})`;
      break;

    case 'create_action':
      if (!title) {
        return {
          content: [
            {
              type: 'text',
              text: '❌ Title is required when creating an action'
            }
          ]
        };
      }
      
      const newAction = new Action(title, context, projectId);
      await db.addAction(newAction);
      
      // If associated with a project, add the action to the project
      if (projectId) {
        const associatedProject = await Queries.getProjectById(projectId);
        if (associatedProject) {
          associatedProject.addAction(newAction.id);
          await db.updateProject(associatedProject);
        }
      }
      
      const projectText = projectId ? ` (Project: ${projectId})` : '';
      result = `✅ Created action: "${title}" ${context}${projectText} (${newAction.id})`;
      break;

    case 'discard':
      result = `🗑️ Discarded: "${item.content}"`;
      break;

    default:
      return {
        content: [
          {
            type: 'text',
            text: `❌ Unknown action: ${action}`
          }
        ]
      };
  }

  // Mark the inbox item as processed and update it
  item.process();
  await db.updateInboxItem(item);

  return {
    content: [
      {
        type: 'text',
        text: `${result}\n📝 Inbox item processed: "${item.content}"`
      }
    ]
  };
}