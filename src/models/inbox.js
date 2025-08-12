import { v4 as uuidv4 } from 'uuid';

export class InboxItem {
  constructor(content) {
    this.id = uuidv4();
    this.content = content;
    this.created = new Date();
    this.processed = false;
  }

  process() {
    this.processed = true;
  }

  static fromJSON(data) {
    const item = Object.create(InboxItem.prototype);
    Object.assign(item, {
      ...data,
      created: new Date(data.created)
    });
    return item;
  }

  toJSON() {
    return {
      id: this.id,
      content: this.content,
      created: this.created.toISOString(),
      processed: this.processed
    };
  }
}