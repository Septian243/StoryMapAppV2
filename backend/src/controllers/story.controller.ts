import type { NextFunction, Request, Response } from 'express';
import {
  createStory,
  deleteStory,
  getMapPins,
  getStoryById,
  listStories,
  updateStory,
} from '../services/story.service';
import {
  createStorySchema,
  listStoriesQuerySchema,
  mapPinsQuerySchema,
  storyIdParamSchema,
  updateStorySchema,
} from '../validators/story.validator';

export async function getStories(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const query = listStoriesQuerySchema.parse(req.query);
    const result = await listStories(query);
    res.status(200).json({
      success: true,
      data: result.stories,
      meta: result.meta,
    });
  } catch (err) {
    next(err);
  }
}

export async function getStoryMapPins(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const query = mapPinsQuerySchema.parse(req.query);
    const pins = await getMapPins(query);
    res.status(200).json({
      success: true,
      data: { pins },
    });
  } catch (err) {
    next(err);
  }
}

export async function getStoryDetail(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const { id } = storyIdParamSchema.parse(req.params);
    const story = await getStoryById(id, req.user);
    res.status(200).json({
      success: true,
      data: { story },
    });
  } catch (err) {
    next(err);
  }
}

export async function createStoryHandler(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const input = createStorySchema.parse(req.body);
    const files = (req.files as Express.Multer.File[] | undefined) ?? [];
    const { story, isDuplicate } = await createStory(req.user!.userId, input, files);
    res.status(isDuplicate ? 200 : 201).json({
      success: true,
      data: { story },
    });
  } catch (err) {
    next(err);
  }
}

export async function updateStoryHandler(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const { id } = storyIdParamSchema.parse(req.params);
    const input = updateStorySchema.parse(req.body);
    const files = (req.files as Express.Multer.File[] | undefined) ?? [];
    const story = await updateStory(id, req.user!.userId, input, files);
    res.status(200).json({
      success: true,
      data: { story },
    });
  } catch (err) {
    next(err);
  }
}

export async function deleteStoryHandler(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const { id } = storyIdParamSchema.parse(req.params);
    await deleteStory(id, req.user!.userId, req.user!.role);
    res.status(200).json({
      success: true,
      data: { message: 'Story deleted successfully' },
    });
  } catch (err) {
    next(err);
  }
}
