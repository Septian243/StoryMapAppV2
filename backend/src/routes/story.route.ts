import { UserRole } from '@prisma/client';
import { Router } from 'express';
import {
  createStoryHandler,
  deleteStoryHandler,
  getStories,
  getStoryDetail,
  getStoryMapPins,
  updateStoryHandler,
} from '../controllers/story.controller';
import { authenticate, optionalAuthenticate } from '../middlewares/auth.middleware';
import { storyCreateRateLimiter } from '../middlewares/rateLimit.middleware';
import { requireRole } from '../middlewares/role.middleware';
import { uploadStoryPhotos } from '../middlewares/upload.middleware';

const storyRouter = Router();

storyRouter.get('/', getStories);
storyRouter.get('/map-pins', getStoryMapPins);
storyRouter.get('/:id', optionalAuthenticate, getStoryDetail);

storyRouter.post(
  '/',
  authenticate,
  requireRole(UserRole.USER),
  storyCreateRateLimiter,
  uploadStoryPhotos,
  createStoryHandler,
);

storyRouter.patch(
  '/:id',
  authenticate,
  requireRole(UserRole.USER),
  uploadStoryPhotos,
  updateStoryHandler,
);

storyRouter.delete('/:id', authenticate, deleteStoryHandler);

export default storyRouter;
