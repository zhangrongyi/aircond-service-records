export class AppError extends Error {
  constructor(public code: string, public status = 400, public detail?: unknown) { super(code); }
}
export const notFound = () => new AppError("not_found", 404);
