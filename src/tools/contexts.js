import { Queries } from '../storage/queries.js';

export const contextTools = [
  {
    name: 'list_by_context',
    description: 'List all next actions organized by context (e.g., @calls, @computer, @errands)',
    inputSchema: {
      type: 'object',
      properties: {
        context: {
          type: 'string',
          description: 'Specific context to filter by (optional, shows all if not specified)'
        }
      }
    }
  },
  {
    name: 'list_contexts',
    description: 'List all available contexts',
    inputSchema: {
      type: 'object',
      properties: {}
    }
  }
];

export async function handleContextTool(name, args) {
  switch (name) {
    case 'list_by_context':
      return await listByContext(args.context);
    case 'list_contexts':
      return await listContexts();
    default:
      throw new Error(`Unknown context tool: ${name}`);
  }
}

async function listByContext(specificContext) {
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

  let filteredActions = actions;
  if (specificContext) {
    filteredActions = actions.filter(action => action.context === specificContext);
    
    if (filteredActions.length === 0) {
      return {
        content: [
          {
            type: 'text',
            text: `📋 No next actions found for context: ${specificContext}`
          }
        ]
      };
    }
  }

  // Group actions by context
  const actionsByContext = {};
  for (const action of filteredActions) {
    if (!actionsByContext[action.context]) {
      actionsByContext[action.context] = [];
    }
    actionsByContext[action.context].push(action);
  }

  // Build the output
  const contextSections = await Promise.all(
    Object.entries(actionsByContext)
      .sort(([a], [b]) => a.localeCompare(b))
      .map(async ([context, contextActions]) => {
        const actionsList = await Promise.all(
          contextActions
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
              
              return `  • ${action.title}${projectText}${dueText}`;
            })
        );

        return `${context} (${contextActions.length}):\n${actionsList.join('\n')}`;
      })
  );

  const title = specificContext 
    ? `📋 Actions for ${specificContext} (${filteredActions.length})`
    : `📋 Next Actions by Context (${filteredActions.length} total)`;

  return {
    content: [
      {
        type: 'text',
        text: `${title}:\n\n${contextSections.join('\n\n')}`
      }
    ]
  };
}

async function listContexts() {
  const contexts = await Queries.getAvailableContexts();
  
  if (contexts.length === 0) {
    return {
      content: [
        {
          type: 'text',
          text: '📋 No contexts found - add some actions first!'
        }
      ]
    };
  }

  // Get action counts for each context
  const contextCounts = await Promise.all(
    contexts.map(async (context) => {
      const contextActions = await Queries.getActionsByContext(context);
      return `${context} (${contextActions.length} actions)`;
    })
  );

  return {
    content: [
      {
        type: 'text',
        text: `📋 Available Contexts (${contexts.length}):\n\n${contextCounts.join('\n')}`
      }
    ]
  };
}