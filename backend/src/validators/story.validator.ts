import { LocationPrivacy } from '@prisma/client';
import { z } from 'zod';

const boundsSchema = z
  .string()
  .trim()
  .transform((val, ctx) => {
    const parts = val.split(',').map((item) => Number(item.trim()));
    if (parts.length !== 4 || parts.some((num) => Number.isNaN(num))) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: 'bounds must be formatted as south,west,north,east',
      });
      return z.NEVER;
    }
    const [south, west, north, east] = parts as [number, number, number, number];
    if (south < -90 || north > 90 || south > north || west < -180 || east > 180) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: 'bounds coordinates are out of valid range',
      });
      return z.NEVER;
    }
    return { south, west, north, east };
  });

function parseKeepPhotoIds(val: unknown): unknown {
  if (typeof val === 'string') {
    const trimmed = val.trim();
    if (!trimmed) return [];
    if (trimmed.startsWith('[')) {
      try {
        return JSON.parse(trimmed);
      } catch {
        return val;
      }
    }
    return trimmed.split(',').map((item) => item.trim());
  }
  return val;
}

export const createStorySchema = z.object({
  title: z.string().trim().min(1, 'Title is required').max(120, 'Title must be at most 120 characters'),
  content: z
    .string()
    .trim()
    .min(1, 'Story content is required')
    .max(3000, 'Story content must be at most 3000 characters'),
  categoryId: z.string().uuid('Invalid categoryId'),
  locationName: z
    .string()
    .trim()
    .min(1, 'Location name is required')
    .max(255, 'Location name must be at most 255 characters'),
  locationPrivacy: z.nativeEnum(LocationPrivacy).default(LocationPrivacy.EXACT),
  exactLat: z.coerce.number().min(-90, 'Latitude must be >= -90').max(90, 'Latitude must be <= 90'),
  exactLng: z.coerce
    .number()
    .min(-180, 'Longitude must be >= -180')
    .max(180, 'Longitude must be <= 180'),
  coverIndex: z.coerce.number().int().min(0).max(4).optional().default(0),
  clientTempId: z.string().trim().min(1).max(100).optional(),
});

export const updateStorySchema = z.object({
  title: z
    .string()
    .trim()
    .min(1, 'Title is required')
    .max(120, 'Title must be at most 120 characters')
    .optional(),
  content: z
    .string()
    .trim()
    .min(1, 'Story content is required')
    .max(3000, 'Story content must be at most 3000 characters')
    .optional(),
  categoryId: z.string().uuid('Invalid categoryId').optional(),
  locationName: z
    .string()
    .trim()
    .min(1, 'Location name is required')
    .max(255, 'Location name must be at most 255 characters')
    .optional(),
  locationPrivacy: z.nativeEnum(LocationPrivacy).optional(),
  exactLat: z.coerce.number().min(-90).max(90).optional(),
  exactLng: z.coerce.number().min(-180).max(180).optional(),
  keepPhotoIds: z.preprocess(parseKeepPhotoIds, z.array(z.string().uuid())).optional(),
  coverPhotoId: z.string().uuid().optional(),
});

export const listStoriesQuerySchema = z.object({
  page: z.coerce.number().int().positive().default(1),
  limit: z.coerce.number().int().min(1).max(50).default(12),
  search: z.string().trim().optional(),
  category: z.string().trim().optional(),
  bounds: boundsSchema.optional(),
  sort: z.enum(['latest', 'trending', 'popular']).default('latest'),
});

export const mapPinsQuerySchema = z.object({
  search: z.string().trim().optional(),
  category: z.string().trim().optional(),
  bounds: boundsSchema.optional(),
});

export const storyIdParamSchema = z.object({
  id: z.string().uuid('Invalid story id'),
});

export type CreateStoryInput = z.infer<typeof createStorySchema>;
export type UpdateStoryInput = z.infer<typeof updateStorySchema>;
export type ListStoriesQuery = z.infer<typeof listStoriesQuerySchema>;
export type MapPinsQuery = z.infer<typeof mapPinsQuerySchema>;
