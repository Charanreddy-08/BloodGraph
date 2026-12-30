export class AppError extends Error {
  constructor(message: string, readonly status: number) {
    super(message);
  }
}

export function toHttpError(e: unknown): { error: string } {
  return { error: e instanceof Error ? e.message : String(e) };
}
