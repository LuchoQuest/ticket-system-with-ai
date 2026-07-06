import type { Request, Response, NextFunction } from 'express';

type HttpError = Error & {
  code?: string;
  status?: number;
};

export const errorHandler = (
  error: unknown,
  req: Request,
  res: Response,
  _next: NextFunction
): void => {
  const err = error instanceof Error ? error as HttpError : new Error('Unknown error') as HttpError;
  console.error('Unhandled Error:', err);

  const isFileValidationError =
    err.code === 'LIMIT_FILE_SIZE'
    || String(err.message || '').startsWith('Solo se permiten');
  const status = isFileValidationError ? 400 : err.status || 500;
  const message = isFileValidationError
    ? err.code === 'LIMIT_FILE_SIZE'
      ? 'La imagen no puede superar los 10 MB.'
      : err.message
    : status === 500
      ? req.method === 'POST' && req.path === '/tickets'
        ? 'No fue posible crear el ticket. Inténtalo nuevamente.'
        : 'Ocurrió un error interno en el servidor.'
      : err.message;

  res.status(status).json({ error: message });
};
