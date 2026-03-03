export class CronjobusError extends Error {
  public readonly statusCode: number;
  public readonly type: string;
  public readonly code?: string;

  constructor(statusCode: number, type: string, message: string, code?: string) {
    super(message);
    this.name = "CronjobusError";
    this.statusCode = statusCode;
    this.type = type;
    this.code = code;
    Object.setPrototypeOf(this, new.target.prototype);
  }
}
