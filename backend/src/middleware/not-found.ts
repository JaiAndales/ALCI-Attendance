import type { Request, Response } from 'express';

export function notFound(_request: Request, response: Response) {
  response.status(404).json({ error: 'Route not found' });
}
