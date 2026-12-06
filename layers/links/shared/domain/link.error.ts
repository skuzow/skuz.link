export class SlugTakenError extends Error {
  constructor() {
    super('Slug already in use');
    this.name = 'SlugTakenError';
  }
}

export class LinkNotFoundError extends Error {
  constructor() {
    super('Link not found');
    this.name = 'LinkNotFoundError';
  }
}
