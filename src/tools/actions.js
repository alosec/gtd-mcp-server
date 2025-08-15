import { db } from '../storage/database.js';
import { Queries } from '../storage/queries.js';
import { Action } from '../models/action.js';

export const actionTools = [
  {
    name: 'add_action',
    description: 'Create a new next action',
    inputSchema: {
      type: 'object',
      properties: {
        title: {
          type: 'string',
          description: 'Title of the action'
        },
        context: {
          type: 'string',
          description: 'Context where this action can be performed (e.g., @calls, @computer, @errands)',
          default: '@computer'
        },
        projectId: {
          type: 'string',
          description: 'ID of the project this action belongs to (optional)'
        },
        due: {
          type: 'string',
          description: 'Due date in ISO format (optional)'
        },
        notes: {
          type: 'string',
          description: 'Notes for the action (optional)'
        }
      },
      required: ['title']
    }
  },
  {
    name: 'complete_task',
    description: 'Mark an action as completed',
    inputSchema: {
      type: 'object',
      properties: {
        actionId: {
          type: 'string',
          description: 'ID of the action to complete'
        }
      },
      required: ['actionId']
    }
  },
  {
    name: 'set_waiting',
    description: 'Mark an action as waiting for someone else',
    inputSchema: {
      type: 'object',
      properties: {
        actionId: {
          type: 'string',
          description: 'ID of the action to set as waiting'
        }
      },
      required: ['actionId']
    }
  },
  {
    name: 'set_next',
    description: 'Mark a waiting action as next action again',
    inputSchema: {
      type: 'object',
      properties: {
        actionId: {
          type: 'string',
          description: 'ID of the action to set as next'
        }
      },
      required: ['actionId']
    }
  },
  {
    name: 'list_next_actions',
    description: 'List all next actions',
    inputSchema: {
      type: 'object',
      properties: {}
    }
  },
  {
    name: 'list_waiting',
    description: 'List all actions waiting for others',
    inputSchema: {
      type: 'object',
      properties: {}
    }
  }
];

export async function handleActionTool(name, args) {
  switch (name) {
    case 'add_action':
      return await addAction(args);
    case 'complete_task':
      return await completeAction(args.actionId);
    case 'set_waiting':
      return await setWaiting(args.actionId);
    case 'set_next':
      return await setNext(args.actionId);
    case 'list_next_actions':
      return await listNextActions();
    case 'list_waiting':
      return await listWaitingActions();
    default:
      throw new Error(`Unknown action tool: ${name}`);
  }
}

async function addAction(args) {
  const { title, context = '@computer', projectId, due, notes = '' } = args;
  
  const action = new Action(title, context, projectId, notes);
  
  if (due) {
    action.setDue(due);
  }
  
  await db.addAction(action);
  
  // If associated with a project, add the action to the project
  if (projectId) {
    const project = await Queries.getProjectById(projectId);
    if (project) {
      project.addAction(action.id);
      await db.updateProject(project);
    }
  }
  
  const projectText = projectId ? ` (Project: ${projectId.slice(0, 8)})` : '';
  const dueText = due ? ` Due: ${new Date(due).toLocaleDateString()}` : '';
  const notesText = notes ? `\nNotes: ${notes}` : '';
  
  return {
    content: [
      {
        type: 'text',
        text: `✅ Created action: "${title}" ${context}${projectText}${dueText}${notesText}\nID: ${action.id}`
      }
    ]
  };
}

async function completeAction(actionId) {
  const action = await Queries.getActionById(actionId);
  if (!action) {
    return {
      content: [
        {
          type: 'text',
          text: `❌ Action not found: ${actionId}`
        }
      ]
    };
  }

  action.complete();
  await db.updateAction(action);

  return {
    content: [
      {
        type: 'text',
        text: `✅ Completed action: "${action.title}"`
      }
    ]
  };
}

async function setWaiting(actionId) {
  const action = await Queries.getActionById(actionId);
  if (!action) {
    return {
      content: [
        {
          type: 'text',
          text: `❌ Action not found: ${actionId}`
        }
      ]
    };
  }

  action.setWaiting();
  await db.updateAction(action);

  return {
    content: [
      {
        type: 'text',
        text: `⏳ Set as waiting: "${action.title}"`
      }
    ]
  };
}

async function setNext(actionId) {
  const action = await Queries.getActionById(actionId);
  if (!action) {
    return {
      content: [
        {
          type: 'text',
          text: `❌ Action not found: ${actionId}`
        }
      ]
    };
  }

  action.setNext();
  await db.updateAction(action);

  return {
    content: [
      {
        type: 'text',
        text: `▶️ Set as next action: "${action.title}"`
      }
    ]
  };
}

async function listNextActions() {
  const actions = await Queries.getNextActions();
  
  if (actions.length === 0) {
    return {
      content: [
        {
          type: 'text',
          text: '✅ No next actions - you\'re all caught up!'
        }
      ]
    };
  }

  const actionsList = await Promise.all(
    actions
      .sort((a, b) => {
        // Sort by due date first (if any), then by creation date
        if (a.due && b.due) return a.due - b.due;
        if (a.due && !b.due) return -1;
        if (!a.due && b.due) return 1;
        return b.created - a.created;
      })
      .map(async (action) => {
        const project = action.project ? await Queries.getProjectById(action.project) : null;
        const projectText = project ? ` [${project.title}]` : '';
        const dueText = action.due ? ` 📅 ${action.due.toLocaleDateString()}` : '';
        
        return `${action.context} ${action.title}${projectText}${dueText}\n   ${action.id.slice(0, 8)}`;
      })
  );

  return {
    content: [
      {
        type: 'text',
        text: `▶️ Next Actions (${actions.length}):\n\n${actionsList.join('\n\n')}`
      }
    ]
  };
}

async function listWaitingActions() {
  const actions = await Queries.getWaitingActions();
  
  if (actions.length === 0) {
    return {
      content: [
        {
          type: 'text',
          text: '⏳ No waiting actions'
        }
      ]
    };
  }

  const actionsList = await Promise.all(
    actions
      .sort((a, b) => b.created - a.created)
      .map(async (action) => {
        const project = action.project ? await Queries.getProjectById(action.project) : null;
        const projectText = project ? ` [${project.title}]` : '';
        
        return `⏳ ${action.title}${projectText}\n   ${action.id.slice(0, 8)} - ${action.created.toLocaleDateString()}`;
      })
  );

  return {
    content: [
      {
        type: 'text',
        text: `⏳ Waiting For (${actions.length}):\n\n${actionsList.join('\n\n')}`
      }
    ]
  };
}