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
        },
        notes: {
          type: 'string',
          description: 'Notes for the project (optional)'
        },
        parentId: {
          type: 'string',
          description: 'ID of the parent project for hierarchical organization (optional)'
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
        },
        force: {
          type: 'boolean',
          description: 'Force completion even with active children (requires cascade policy)'
        },
        cascade: {
          type: 'string',
          enum: ['move_to_parent', 'move_to_root'],
          description: 'How to handle child projects when force=true (move_to_parent default, move_to_root)'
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
  },
  {
    name: 'set_project_parent',
    description: 'Set or change the parent project for hierarchical organization',
    inputSchema: {
      type: 'object',
      properties: {
        projectId: {
          type: 'string',
          description: 'ID of the project to modify'
        },
        parentId: {
          type: 'string',
          description: 'ID of the parent project (null to remove parent)'
        }
      },
      required: ['projectId']
    }
  },
  {
    name: 'list_project_hierarchy',
    description: 'List projects in hierarchical tree structure',
    inputSchema: {
      type: 'object',
      properties: {
        rootId: {
          type: 'string',
          description: 'Root project ID to start from (optional, shows all roots if not specified)'
        },
        maxDepth: {
          type: 'number',
          description: 'Maximum depth to display (default: unlimited)'
        },
        status: {
          type: 'string',
          enum: ['active', 'someday', 'completed', 'all'],
          description: 'Filter by project status (default: active)'
        }
      }
    }
  },
  {
    name: 'move_project_to_root',
    description: 'Move a project to root level (remove parent)',
    inputSchema: {
      type: 'object',
      properties: {
        projectId: {
          type: 'string',
          description: 'ID of the project to move to root'
        }
      },
      required: ['projectId']
    }
  },
  {
    name: 'delete_project',
    description: 'Delete a project permanently (use with caution)',
    inputSchema: {
      type: 'object',
      properties: {
        projectId: {
          type: 'string',
          description: 'ID of the project to delete'
        },
        cascade: {
          type: 'string',
          enum: ['move_to_parent', 'move_to_root', 'delete_children'],
          description: 'How to handle child projects: move_to_parent (default), move_to_root, or delete_children'
        }
      },
      required: ['projectId']
    }
  }
];

export async function handleProjectTool(name, args) {
  switch (name) {
    case 'create_project':
      return await createProject(args.title, args.description, args.notes, args.parentId);
    case 'list_projects':
      return await listProjects(args.status || 'active');
    case 'complete_project':
      return await completeProject(args.projectId, args.force, args.cascade);
    case 'move_to_someday':
      return await moveToSomeday(args.projectId);
    case 'activate_project':
      return await activateProject(args.projectId);
    case 'set_project_parent':
      return await setProjectParent(args.projectId, args.parentId);
    case 'list_project_hierarchy':
      return await listProjectHierarchy(args.rootId, args.maxDepth, args.status);
    case 'move_project_to_root':
      return await moveProjectToRoot(args.projectId);
    case 'delete_project':
      return await deleteProject(args.projectId, args.cascade);
    default:
      throw new Error(`Unknown project tool: ${name}`);
  }
}

async function createProject(title, description = '', notes = '', parentId = null) {
  const project = new Project(title, description, notes, parentId);
  
  // Set up hierarchy if parent is specified
  if (parentId) {
    try {
      await Queries.updateProjectHierarchy(project, parentId);
    } catch (error) {
      return {
        content: [
          {
            type: 'text',
            text: `❌ Error creating project: ${error.message}`
          }
        ]
      };
    }
  } else {
    await db.addProject(project);
  }
  
  const parentText = parentId ? `\nParent: ${parentId.slice(0, 8)}` : '';
  
  return {
    content: [
      {
        type: 'text',
        text: `📁 Created project: "${title}"\nID: ${project.id}${parentText}\n${description ? `Description: ${description}` : ''}${notes ? `\nNotes: ${notes}` : ''}`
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

async function completeProject(projectId, force = false, cascade = 'move_to_parent') {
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

  // Get child projects and filter for active ones
  const children = await Queries.getChildProjects(project.id);
  const activeChildren = children.filter(child => child.status === 'active');
  
  // Debug info to understand what children exist
  console.log(`Project ${project.title} has ${children.length} total children, ${activeChildren.length} active`);
  console.log('Active children:', activeChildren.map(c => `${c.title} (${c.status})`));
  
  // Block completion if active children exist and not forced
  if (activeChildren.length > 0 && !force) {
    const childList = activeChildren.map(c => `  • ${c.title}`).join('\n');
    return {
      content: [
        {
          type: 'text',
          text: `🚫 Cannot complete "${project.title}" - it has ${activeChildren.length} active child projects:\n${childList}\n\nOptions:\n  • Complete/move child projects first\n  • Use force=true with cascade policy\n  • Use delete_project instead`
        }
      ]
    };
  }

  // Handle child projects if forced completion
  if (activeChildren.length > 0 && force) {
    try {
      for (const child of activeChildren) {
        if (cascade === 'move_to_root') {
          await Queries.updateProjectHierarchy(child, null);
        } else { // move_to_parent (default)
          await Queries.updateProjectHierarchy(child, project.parentId);
        }
      }
    } catch (error) {
      return {
        content: [
          {
            type: 'text',
            text: `❌ Error handling child projects: ${error.message}`
          }
        ]
      };
    }
  }

  project.complete();
  await db.updateProject(project);

  const childText = activeChildren.length > 0 ? 
    `\n${activeChildren.length} child projects moved with '${cascade}' policy` : '';

  return {
    content: [
      {
        type: 'text',
        text: `✅ Completed project: "${project.title}" (removed from active hierarchy)${childText}`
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

async function setProjectParent(projectId, parentId) {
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
  
  try {
    await Queries.updateProjectHierarchy(project, parentId);
    const parentName = parentId ? 
      (await Queries.getProjectById(parentId))?.title || 'Unknown' : 
      'Root Level';
    
    return {
      content: [
        {
          type: 'text',
          text: `🔗 Moved "${project.title}" under "${parentName}"`
        }
      ]
    };
  } catch (error) {
    return {
      content: [
        {
          type: 'text',
          text: `❌ Error: ${error.message}`
        }
      ]
    };
  }
}

async function listProjectHierarchy(rootId = null, maxDepth = null, status = 'active') {
  const trees = await Queries.getProjectHierarchy(rootId, status);
  
  if (trees.length === 0) {
    return {
      content: [
        {
          type: 'text',
          text: `📊 No projects found for hierarchy display`
        }
      ]
    };
  }
  
  const formatTree = async (project, depth = 0) => {
    if (maxDepth !== null && depth > maxDepth) return '';
    
    const indent = '  '.repeat(depth);
    const statusIcon = project.status === 'active' ? '🟢' : 
                      project.status === 'someday' ? '🟡' : '✅';
    
    const actions = await Queries.getProjectActions(project.id);
    const nextActions = actions.filter(action => action.status === 'next').length;
    const actionText = nextActions > 0 ? ` (${nextActions} next actions)` : '';
    
    let result = `${indent}${statusIcon} ${project.title}${actionText}\n`;
    result += `${indent}   ${project.id.slice(0, 8)} - ${project.description || 'No description'}\n`;
    
    if (project.childProjects && project.childProjects.length > 0) {
      for (const child of project.childProjects) {
        result += await formatTree(child, depth + 1);
      }
    }
    
    return result;
  };
  
  let hierarchyText = '';
  for (const tree of trees) {
    hierarchyText += await formatTree(tree, 0);
    hierarchyText += '\n';
  }
  
  return {
    content: [
      {
        type: 'text',
        text: `📊 Project Hierarchy:\n\n${hierarchyText.trim()}`
      }
    ]
  };
}

async function moveProjectToRoot(projectId) {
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
  
  try {
    await Queries.updateProjectHierarchy(project, null);
    
    return {
      content: [
        {
          type: 'text',
          text: `🏠 Moved "${project.title}" to root level`
        }
      ]
    };
  } catch (error) {
    return {
      content: [
        {
          type: 'text',
          text: `❌ Error: ${error.message}`
        }
      ]
    };
  }
}

async function deleteProject(projectId, cascade = 'move_to_parent') {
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

  try {
    // Handle child projects based on cascade policy
    const children = await Queries.getChildProjects(project.id);
    
    if (children.length > 0) {
      switch (cascade) {
        case 'move_to_parent':
          // Move children to this project's parent (or root if no parent)
          for (const child of children) {
            await Queries.updateProjectHierarchy(child, project.parentId);
          }
          break;
        
        case 'move_to_root':
          // Move all children to root level
          for (const child of children) {
            await Queries.updateProjectHierarchy(child, null);
          }
          break;
        
        case 'delete_children':
          // Recursively delete all children
          for (const child of children) {
            await deleteProject(child.id, 'delete_children');
          }
          break;
      }
    }

    // Remove from parent's children array
    if (project.parentId) {
      const parent = await Queries.getProjectById(project.parentId);
      if (parent) {
        parent.removeChild(project.id);
        await db.updateProject(parent);
      }
    }

    // Delete all actions associated with this project
    const actions = await Queries.getProjectActions(project.id);
    for (const action of actions) {
      await db.deleteAction(action.id);
    }

    // Finally delete the project itself
    await db.deleteProject(project.id);

    const childText = children.length > 0 ? 
      `\n${children.length} child projects handled with '${cascade}' policy` : '';

    return {
      content: [
        {
          type: 'text',
          text: `🗑️ Deleted project: "${project.title}"${childText}`
        }
      ]
    };
  } catch (error) {
    return {
      content: [
        {
          type: 'text',
          text: `❌ Error deleting project: ${error.message}`
        }
      ]
    };
  }
}