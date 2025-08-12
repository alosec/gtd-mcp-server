import { v4 as uuidv4 } from 'uuid';

export class Project {
  constructor(title, description = '') {
    this.id = uuidv4();
    this.title = title;
    this.description = description;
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

  static fromJSON(data) {
    const project = Object.create(Project.prototype);
    Object.assign(project, {
      ...data,
      created: new Date(data.created)
    });
    return project;
  }

  toJSON() {
    return {
      id: this.id,
      title: this.title,
      description: this.description,
      status: this.status,
      created: this.created.toISOString(),
      actions: this.actions
    };
  }
}