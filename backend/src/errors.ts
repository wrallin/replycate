export class NotFound extends Error {}
export class Conflict extends Error {}
export class InvalidInput extends Error {}

export class DataRequestError extends Error {
  readonly statusCode: 400 | 404 | 500;

  constructor(statusCode: 400 | 404 | 500, message: string) {
    super(message);
    this.statusCode = statusCode;
  }
}
