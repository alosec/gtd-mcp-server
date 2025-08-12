import { db } from '../storage/database.js';
import { Queries } from '../storage/queries.js';
import { Project } from '../models/project.js';

export const projectTools = [
  {
    name: 'create_project',
    description: 'Create a new project',
    inputSchema: {
      type: 'object',
      properties: {
        title: {
          type: 'string',
          description: 'Title of the project'
        },
        description: {
          type: 'string',
          description: 'Description of the project (optional)'
        }
      },
      required: ['title']
    }
  },
  {
    name: 'list_projects',
    description: 'List all active projects',
    inputSchema: {
      type: 'object',
      properties: {
        status: {
          type: 'string',
          enum: ['active', 'someday', 'completed', 'all'],
          description: 'Filter projects by status (defaults to active)'
        }
      }
    }
  },
  {
    name: 'complete_project',
    description: 'Mark a project as completed',
    inputSchema: {
      type: 'object',
      properties: {
        projectId: {
          type: 'string',
          description: 'ID of the project to complete'
        }
      },
      required: ['projectId']
    }
  },
  {
    name: 'move_to_someday',
    description: 'Move a project to someday/maybe',
    inputSchema: {
      type: 'object',
      properties: {
        projectId: {
          type: 'string',
          description: 'ID of the project to move to someday'
        }
      },
      required: ['projectId']
    }
  },
  {
    name: 'activate_project',
    description: 'Move a project from someday/maybe to active',
    inputSchema: {
      type: 'object',
      properties: {
        projectId: {
          type: 'string',
          description: 'ID of the project to activate'
        }
      },
      required: ['projectId']
    }
  }
];

export async function handleProjectTool(name, args) {
  switch (name) {
    case 'create_project':
      return await createProject(args.title, args.description);
    case 'list_projects':
      return await listProjects(args.status || 'active');
    case 'complete_project':
      return await completeProject(args.projectId);
    case 'move_to_someday':
      return await moveToSomeday(args.projectId);
    case 'activate_project':
      return await activateProject(args.projectId);
    default:
      throw new Error(`Unknown project tool: ${name}`);
  }
}

async function createProject(title, description = '') {
  const project = new Project(title, description);
  await db.addProject(project);
  
  return {
    content: [
      {
        type: 'text',
        text: `📁 Created project: "${title}"\nID: ${project.id}\n${description ? `Description: ${description}` : ''}`
      }
    ]
  };
}

async function listProjects(status) {
  let projects;
  
  if (status === 'all') {
    projects = await db.getProjects();
  } else {
    projects = await db.getProjects();
    projects = projects.filter(project => project.status === status);
  }

  if (projects.length === 0) {
    const statusText = status === 'all' ? '' : ` (${status})`;
    return {
      content: [
        {
          type: 'text',
          text: `📁 No projects found${statusText}`
        }
      ]
    };
  }

  const projectsList = await Promise.all(
    projects
      .sort((a, b) => b.created - a.created)
      .map(async (project) => {
        const actions = await Queries.getProjectActions(project.id);
        const nextActions = actions.filter(action => action.status === 'next').length;
        const actionText = nextActions > 0 ? ` (${nextActions} next actions)` : '';
        const statusIcon = project.status === 'active' ? '🟢' : 
                          project.status === 'someday' ? '🟡' : '✅';
        
        return `${statusIcon} ${project.title}${actionText}\n   ${project.id.slice(0, 8)} - ${project.description || 'No description'}`;
      })
  );

  const statusText = status === 'all' ? 'All Projects' : `${status.charAt(0).toUpperCase() + status.slice(1)} Projects`;

  return {
    content: [
      {
        type: 'text',
        text: `📁 ${statusText} (${projects.length}):\n\n${projectsList.join('\n\n')}`
      }
    ]
  };
}

async function completeProject(projectId) {
  const project = await Queries.getProjectById(projectId);
  if (!project) {
    return {
      content: [
        {
          type: 'text',
          text: `❌ Project not found: ${projectId}`
        }
      ]
    };
  }

  project.complete();
  await db.updateProject(project);

  return {
    content: [
      {
        type: 'text',
        text: `✅ Completed project: "${project.title}"`
      }
    ]
  };
}

async function moveToSomeday(projectId) {
  const project = await Queries.getProjectById(projectId);
  if (!project) {
    return {
      content: [
        {
          type: 'text',
          text: `❌ Project not found: ${projectId}`
        }
      ]
    };
  }

  project.moveToSomeday();
  await db.updateProject(project);

  return {
    content: [
      {
        type: 'text',
        text: `🟡 Moved to someday/maybe: "${project.title}"`
      }
    ]
  };
}

async function activateProject(projectId) {
  const project = await Queries.getProjectById(projectId);
  if (!project) {
    return {
      content: [
        {
          type: 'text',
          text: `❌ Project not found: ${projectId}`
        }
      ]
    };
  }

  project.activate();
  await db.updateProject(project);

  return {
    content: [
      {
        type: 'text',
        text: `🟢 Activated project: "${project.title}"`
      }
    ]
  };
}