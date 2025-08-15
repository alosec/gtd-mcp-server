import { v4 as uuidv4 } from 'uuid';

export class Project {
  constructor(title, description = '', notes = '', parentId = null) {
    this.id = uuidv4();
    this.title = title;
    this.description = description;
    this.notes = notes;
    this.parentId = parentId;
    this.children = [];
    this.level = 0;
    this.status = 'active';
    this.created = new Date();
    this.actions = [];
  }

  addAction(actionId) {
    if (!this.actions.includes(actionId)) {
      this.actions.push(actionId);
    }
  }

  removeAction(actionId) {
    this.actions = this.actions.filter(id => id !== actionId);
  }

  complete() {
    this.status = 'completed';
  }

  moveToSomeday() {
    this.status = 'someday';
  }

  activate() {
    this.status = 'active';
  }

  setParent(parentId) {
    this.parentId = parentId;
  }

  addChild(childId) {
    if (!this.children.includes(childId)) {
      this.children.push(childId);
    }
  }

  removeChild(childId) {
    this.children = this.children.filter(id => id !== childId);
  }

  static fromJSON(data) {
    const project = Object.create(Project.prototype);
    Object.assign(project, {
      ...data,
      notes: data.notes || '',
      parentId: data.parentId || null,
      children: data.children || [],
      level: data.level || 0,
      created: new Date(data.created)
    });
    return project;
  }

  toJSON() {
    return {
      id: this.id,
      title: this.title,
      description: this.description,
      notes: this.notes,
      parentId: this.parentId,
      children: this.children,
      level: this.level,
      status: this.status,
      created: this.created.toISOString(),
      actions: this.actions
    };
  }
}