import fs from 'fs/promises';
import path from 'path';
import { InboxItem } from '../models/inbox.js';
import { Project } from '../models/project.js';
import { Action } from '../models/action.js';

class Database {
  constructor(dataDir = './data') {
    this.dataDir = dataDir;
    this.inboxFile = path.join(dataDir, 'inbox.json');
    this.projectsFile = path.join(dataDir, 'projects.json');
    this.actionsFile = path.join(dataDir, 'actions.json');
  }

  async init() {
    await fs.mkdir(this.dataDir, { recursive: true });
    await this.ensureFile(this.inboxFile, []);
    await this.ensureFile(this.projectsFile, []);
    await this.ensureFile(this.actionsFile, []);
  }

  async ensureFile(filePath, defaultData) {
    try {
      await fs.access(filePath);
    } catch {
      await fs.writeFile(filePath, JSON.stringify(defaultData, null, 2));
    }
  }

  async readJSON(filePath) {
    const data = await fs.readFile(filePath, 'utf8');
    return JSON.parse(data);
  }

  async writeJSON(filePath, data) {
    await fs.writeFile(filePath, JSON.stringify(data, null, 2));
  }

  // Inbox operations
  async getInboxItems() {
    const data = await this.readJSON(this.inboxFile);
    return data.map(item => InboxItem.fromJSON(item));
  }

  async addInboxItem(item) {
    const items = await this.readJSON(this.inboxFile);
    items.push(item.toJSON());
    await this.writeJSON(this.inboxFile, items);
    return item;
  }

  async updateInboxItem(item) {
    const items = await this.readJSON(this.inboxFile);
    const index = items.findIndex(i => i.id === item.id);
    if (index !== -1) {
      items[index] = item.toJSON();
      await this.writeJSON(this.inboxFile, items);
    }
    return item;
  }

  async deleteInboxItem(id) {
    const items = await this.readJSON(this.inboxFile);
    const filtered = items.filter(item => item.id !== id);
    await this.writeJSON(this.inboxFile, filtered);
  }

  // Project operations
  async getProjects() {
    const data = await this.readJSON(this.projectsFile);
    return data.map(project => Project.fromJSON(project));
  }

  async addProject(project) {
    const projects = await this.readJSON(this.projectsFile);
    projects.push(project.toJSON());
    await this.writeJSON(this.projectsFile, projects);
    return project;
  }

  async updateProject(project) {
    const projects = await this.readJSON(this.projectsFile);
    const index = projects.findIndex(p => p.id === project.id);
    if (index !== -1) {
      projects[index] = project.toJSON();
      await this.writeJSON(this.projectsFile, projects);
    }
    return project;
  }

  async deleteProject(id) {
    const projects = await this.readJSON(this.projectsFile);
    const filtered = projects.filter(project => project.id !== id);
    await this.writeJSON(this.projectsFile, filtered);
  }

  // Action operations
  async getActions() {
    const data = await this.readJSON(this.actionsFile);
    return data.map(action => Action.fromJSON(action));
  }

  async addAction(action) {
    const actions = await this.readJSON(this.actionsFile);
    actions.push(action.toJSON());
    await this.writeJSON(this.actionsFile, actions);
    return action;
  }

  async updateAction(action) {
    const actions = await this.readJSON(this.actionsFile);
    const index = actions.findIndex(a => a.id === action.id);
    if (index !== -1) {
      actions[index] = action.toJSON();
      await this.writeJSON(this.actionsFile, actions);
    }
    return action;
  }

  async deleteAction(id) {
    const actions = await this.readJSON(this.actionsFile);
    const filtered = actions.filter(action => action.id !== id);
    await this.writeJSON(this.actionsFile, filtered);
  }
}

export const db = new Database();