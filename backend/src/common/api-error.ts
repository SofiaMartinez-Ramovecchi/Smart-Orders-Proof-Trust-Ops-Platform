import { HttpException } from '@nestjs/common';

/**
 * Every API error has the same shape: { error: { code, message } }.
 * `message` is shown to end users verbatim, so it is plain Spanish.
 */
export class ApiError extends HttpException {
  constructor(status: number, readonly code: string, message: string, extra: Record<string, unknown> = {}) {
    super({ error: { code, message }, ...extra }, status);
  }
}

export const badRequest = (code: string, message: string) => new ApiError(400, code, message);
export const unauthorized = (code: string, message: string) => new ApiError(401, code, message);
export const forbidden = (message = 'No tenés permiso para hacer esto.', code = 'FORBIDDEN') => new ApiError(403, code, message);
export const notFound = (message: string) => new ApiError(404, 'NOT_FOUND', message);
export const conflict = (code: string, message: string) => new ApiError(409, code, message);
