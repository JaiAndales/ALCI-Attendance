import type { NextFunction, Request, RequestHandler, Response } from 'express';

export function asyncRoute(handler: (request: Request, response: Response, next: NextFunction) => Promise<unknown> | unknown): RequestHandler {
  return (request, response, next) => { void Promise.resolve().then(() => handler(request, response, next)).catch(next); };
}
