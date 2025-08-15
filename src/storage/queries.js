import { db } from './database.js';

export class Queries {
  static async getUnprocessedInboxItems() {
    const items = await db.getInboxItems();
    return items.filter(item => !item.processed);
  }

  static async getActiveProjects() {
    const projects = await db.getProjects();
    return projects.filter(project => project.status === 'active');
  }

  static async getActionsByContext(context) {
    const actions = await db.getActions();
    return actions.filter(action => 
      action.context === context && action.status === 'next'
    );
  }

  static async getNextActions() {
    const actions = await db.getActions();
    return actions.filter(action => action.status === 'next');
  }

  static async getWaitingActions() {
    const actions = await db.getActions();
    return actions.filter(action => action.status === 'waiting');
  }

  static async getProjectActions(projectId) {
    const actions = await db.getActions();
    return actions.filter(action => action.project === projectId);
  }

  static async getAvailableContexts() {
    const actions = await db.getActions();
    const contexts = new Set(actions.map(action => action.context));
    return Array.from(contexts).sort();
  }

  static async getProjectById(id) {
    const projects = await db.getProjects();
    
    // Try exact match first (full UUID)
    let matches = projects.filter(project => project.id === id);
    
    // If no exact match, try partial match
    if (matches.length === 0) {
      matches = projects.filter(project => project.id.startsWith(id));
    }
    
    // Handle collisions
    if (matches.length > 1) {
      throw new Error(`Ambiguous ID "${id}" matches multiple projects: ${matches.map(p => p.title).join(', ')}`);
    }
    
    return matches[0] || null;
  }

  static async getActionById(id) {
    const actions = await db.getActions();
    
    // Try exact match first (full UUID)
    let matches = actions.filter(action => action.id === id);
    
    // If no exact match, try partial match
    if (matches.length === 0) {
      matches = actions.filter(action => action.id.startsWith(id));
    }
    
    // Handle collisions
    if (matches.length > 1) {
      throw new Error(`Ambiguous ID "${id}" matches multiple actions: ${matches.map(a => a.title).join(', ')}`);
    }
    
    return matches[0] || null;
  }

  static async getInboxItemById(id) {
    const items = await db.getInboxItems();
    
    // Try exact match first (full UUID)
    let matches = items.filter(item => item.id === id);
    
    // If no exact match, try partial match
    if (matches.length === 0) {
      matches = items.filter(item => item.id.startsWith(id));
    }
    
    // Handle collisions
    if (matches.length > 1) {
      throw new Error(`Ambiguous ID "${id}" matches multiple inbox items: ${matches.map(i => i.content).join(', ')}`);
    }
    
    return matches[0] || null;
  }

  // Hierarchy management methods
  static async getChildProjects(parentId) {
    const projects = await db.getProjects();
    return projects.filter(project => project.parentId === parentId);
  }

  static async getRootProjects() {
    const projects = await db.getProjects();
    return projects.filter(project => !project.parentId);
  }

  static async validateHierarchy(projectId, potentialParentId) {
    if (projectId === potentialParentId) {
      throw new Error('A project cannot be its own parent');
    }
    
    // Check if potential parent is descendant of project
    const visited = new Set();
    let currentId = potentialParentId;
    
    while (currentId) {
      if (visited.has(currentId)) {
        throw new Error('Circular dependency detected in project hierarchy');
      }
      visited.add(currentId);
      
      if (currentId === projectId) {
        throw new Error('Cannot create circular dependency: proposed parent is a descendant');
      }
      
      const current = await this.getProjectById(currentId);
      if (!current) break;
      
      currentId = current.parentId;
      
      if (visited.size > 10) {
        throw new Error('Hierarchy too deep (max 10 levels)');
      }
    }
  }

  static async calculateLevel(projectId) {
    let level = 0;
    let current = await this.getProjectById(projectId);
    
    while (current && current.parentId) {
      level++;
      current = await this.getProjectById(current.parentId);
      if (level > 10) {
        throw new Error('Hierarchy too deep (max 10 levels)');
      }
    }
    
    return level;
  }

  static async updateProjectHierarchy(project, newParentId) {
    // Validate hierarchy first
    if (newParentId) {
      await this.validateHierarchy(project.id, newParentId);
    }
    
    // Remove from old parent
    if (project.parentId) {
      const oldParent = await this.getProjectById(project.parentId);
      if (oldParent) {
        oldParent.removeChild(project.id);
        await db.updateProject(oldParent);
      }
    }
    
    // Add to new parent
    if (newParentId) {
      const newParent = await this.getProjectById(newParentId);
      if (!newParent) {
        throw new Error(`Parent project not found: ${newParentId}`);
      }
      newParent.addChild(project.id);
      await db.updateProject(newParent);
    }
    
    // Update project
    project.setParent(newParentId);
    project.level = await this.calculateLevel(project.id);
    await db.updateProject(project);
    
    // Update children levels recursively
    await this.updateChildrenLevels(project.id);
  }

  static async updateChildrenLevels(projectId) {
    const children = await this.getChildProjects(projectId);
    
    for (const child of children) {
      child.level = await this.calculateLevel(child.id);
      await db.updateProject(child);
      await this.updateChildrenLevels(child.id);
    }
  }

  static async getProjectHierarchy(rootId = null, status = 'active') {
    const projects = await db.getProjects();
    
    // Filter by status if specified
    const filteredProjects = status === 'all' ? 
      projects : 
      projects.filter(p => p.status === status);
    
    const roots = rootId ? 
      filteredProjects.filter(p => p.id === rootId || p.id.startsWith(rootId)) : 
      filteredProjects.filter(p => !p.parentId);
    
    const buildTree = (parent) => {
      const children = filteredProjects.filter(p => {
        if (!p.parentId) return false;
        // Handle both exact match and partial match for flexible ID handling
        return p.parentId === parent.id || parent.id.startsWith(p.parentId);
      });
      parent.childProjects = children.map(child => buildTree(child));
      return parent;
    };
    
    return roots.map(root => buildTree(root));
  }
}