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
    return projects.find(project => project.id === id);
  }

  static async getActionById(id) {
    const actions = await db.getActions();
    return actions.find(action => action.id === id);
  }

  static async getInboxItemById(id) {
    const items = await db.getInboxItems();
    return items.find(item => item.id === id);
  }
}