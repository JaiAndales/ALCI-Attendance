import type { ErrorRequestHandler } from 'express';
import { ZodError } from 'zod';

export const errorHandler: ErrorRequestHandler = (error, _request, response, _next) => {
  if (error instanceof ZodError) {
    response.status(400).json({ error: 'Request validation failed.', details: error.issues.map(issue => ({ field: issue.path.join('.'), message: issue.message })) });
    return;
  }
  if (error?.code === '23505') {
    response.status(409).json({ error: 'A record with the same unique value already exists.' });
    return;
  }
  if (error?.code === '23503' || error?.code === '23514') {
    response.status(400).json({ error: 'One or more related values are invalid.' });
    return;
  }
  if (error?.type === 'entity.too.large' || error?.code === 'LIMIT_FILE_SIZE') {
    response.status(413).json({ error: 'The uploaded file exceeds the 8 MB limit.' });
    return;
  }
  console.error('Request failed:', error instanceof Error ? error.message : 'Unknown error');
  response.status(500).json({ error: 'The server could not complete the request.' });
};
