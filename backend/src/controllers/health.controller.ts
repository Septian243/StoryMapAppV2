import type { Request, Response } from 'express';

export function getHealth(_req: Request, res: Response): void {
  res.status(200).json({
    success: true,
    data: {
      status: 'ok',
      service: 'storymapapp-backend',
      timestamp: new Date().toISOString(),
    },
  });
}
