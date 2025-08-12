import { v4 as uuidv4 } from 'uuid';

export class Action {
  constructor(title, context = '@computer', projectId = null) {
    this.id = uuidv4();
    this.title = title;
    this.context = context;
    this.project = projectId;
    this.status = 'next';
    this.created = new Date();
    this.due = null;
  }

  setDue(date) {
    this.due = new Date(date);
  }

  complete() {
    this.status = 'completed';
  }

  setWaiting() {
    this.status = 'waiting';
  }

  setNext() {
    this.status = 'next';
  }

  static fromJSON(data) {
    const action = Object.create(Action.prototype);
    Object.assign(action, {
      ...data,
      created: new Date(data.created),
      due: data.due ? new Date(data.due) : null
    });
    return action;
  }

  toJSON() {
    return {
      id: this.id,
      title: this.title,
      context: this.context,
      project: this.project,
      status: this.status,
      created: this.created.toISOString(),
      due: this.due ? this.due.toISOString() : null
    };
  }
}