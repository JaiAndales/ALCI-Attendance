import type { Request, Response } from 'express';
import { getHealth } from '../services/health.service.js';

export function healthController(_request: Request, response: Response) {
  response.status(200).json(getHealth());
}
