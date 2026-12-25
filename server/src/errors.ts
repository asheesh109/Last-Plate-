export class Failure extends Error {
  constructor(
    public status: number,
    public code: string,
    message: string,
  ) {
    super(message);
  }
}
export function found<T>(record: T): NonNullable<T> {
  if (!record) throw new Failure(404, "NOT_FOUND", "Record not found");
  return record;
}
export function conflict(message: string): never {
  throw new Failure(409, "CONFLICT", message);
}
