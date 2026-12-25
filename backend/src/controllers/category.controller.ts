import type { NextFunction, Request, Response } from 'express';
import { listActiveCategories } from '../services/category.service';

export async function getCategories(
  _req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const categories = await listActiveCategories();
    res.status(200).json({
      success: true,
      data: { categories },
    });
  } catch (err) {
    next(err);
  }
}
