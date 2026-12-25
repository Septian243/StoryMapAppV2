import { Prisma, UserRole } from '@prisma/client';
import { destroyImage, uploadImageBuffer, type UploadedImageResult } from '../config/cloudinary';
import { prisma } from '../config/prisma';
import { AppError } from '../middlewares/error.middleware';
import type {
  CreateStoryInput,
  ListStoriesQuery,
  MapPinsQuery,
  UpdateStoryInput,
} from '../validators/story.validator';
import { computeDisplayCoordinates } from './location.service';

const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

const STORY_PUBLIC_SELECT = {
  id: true,
  clientTempId: true,
  title: true,
  content: true,
  locationName: true,
  locationPrivacy: true,
  displayLat: true,
  displayLng: true,
  isHidden: true,
  createdAt: true,
  updatedAt: true,
  author: {
    select: {
      id: true,
      username: true,
      name: true,
      avatarUrl: true,
    },
  },
  category: {
    select: {
      id: true,
      slug: true,
      nameId: true,
      nameEn: true,
      colorHex: true,
      iconName: true,
    },
  },
  photos: {
    orderBy: { sortOrder: 'asc' as const },
    select: {
      id: true,
      imageUrl: true,
      sortOrder: true,
    },
  },
  _count: {
    select: {
      likes: true,
      comments: true,
    },
  },
} satisfies Prisma.StorySelect;

type SelectedStory = Prisma.StoryGetPayload<{ select: typeof STORY_PUBLIC_SELECT }>;

function formatPublicStory(
  story: SelectedStory,
  viewerFlags?: { isLiked: boolean; isBookmarked: boolean },
) {
  return {
    id: story.id,
    clientTempId: story.clientTempId,
    title: story.title,
    content: story.content,
    locationName: story.locationName,
    locationPrivacy: story.locationPrivacy,
    displayLat: story.displayLat,
    displayLng: story.displayLng,
    isHidden: story.isHidden,
    createdAt: story.createdAt,
    updatedAt: story.updatedAt,
    author: story.author,
    category: story.category,
    photos: story.photos,
    coverUrl: story.photos[0]?.imageUrl ?? null,
    likesCount: story._count.likes,
    commentsCount: story._count.comments,
    ...(viewerFlags ? viewerFlags : {}),
  };
}

function buildStoryWhere(filters: {
  search?: string;
  category?: string;
  bounds?: { south: number; west: number; north: number; east: number };
}): Prisma.StoryWhereInput {
  const where: Prisma.StoryWhereInput = {
    isHidden: false,
  };

  if (filters.search) {
    where.OR = [
      { title: { contains: filters.search, mode: 'insensitive' } },
      { content: { contains: filters.search, mode: 'insensitive' } },
      { locationName: { contains: filters.search, mode: 'insensitive' } },
    ];
  }

  if (filters.category) {
    if (UUID_REGEX.test(filters.category)) {
      where.categoryId = filters.category;
    } else {
      where.category = { slug: filters.category };
    }
  }

  if (filters.bounds) {
    const { south, west, north, east } = filters.bounds;
    where.displayLat = { gte: south, lte: north };
    if (west <= east) {
      where.displayLng = { gte: west, lte: east };
    } else {
      where.AND = [
        {
          OR: [{ displayLng: { gte: west } }, { displayLng: { lte: east } }],
        },
      ];
    }
  }

  return where;
}

export async function listStories(query: ListStoriesQuery) {
  const where = buildStoryWhere(query);
  const skip = (query.page - 1) * query.limit;

  if (query.sort === 'trending') {
    const matching = await prisma.story.findMany({
      where,
      select: { id: true, createdAt: true },
      orderBy: { createdAt: 'desc' },
    });

    const total = matching.length;
    if (total === 0) {
      return {
        stories: [],
        meta: { page: query.page, limit: query.limit, total: 0, hasMore: false },
      };
    }

    const thirtyDaysAgo = new Date(Date.now() - 30 * 24 * 60 * 60 * 1000);
    const matchingIds = matching.map((item) => item.id);

    const recentLikes = await prisma.like.groupBy({
      by: ['storyId'],
      where: {
        storyId: { in: matchingIds },
        createdAt: { gte: thirtyDaysAgo },
      },
      _count: { storyId: true },
    });

    const likesMap = new Map<string, number>(
      recentLikes.map((row) => [row.storyId, row._count.storyId]),
    );

    const sortedIds = [...matching]
      .sort((a, b) => {
        const diff = (likesMap.get(b.id) ?? 0) - (likesMap.get(a.id) ?? 0);
        if (diff !== 0) return diff;
        return b.createdAt.getTime() - a.createdAt.getTime();
      })
      .slice(skip, skip + query.limit)
      .map((item) => item.id);

    if (sortedIds.length === 0) {
      return {
        stories: [],
        meta: { page: query.page, limit: query.limit, total, hasMore: false },
      };
    }

    const rows = await prisma.story.findMany({
      where: { id: { in: sortedIds } },
      select: STORY_PUBLIC_SELECT,
    });
    const rowById = new Map(rows.map((row) => [row.id, row]));
    const orderedStories = sortedIds
      .map((id) => rowById.get(id))
      .filter((row): row is SelectedStory => Boolean(row))
      .map((row) => formatPublicStory(row));

    return {
      stories: orderedStories,
      meta: {
        page: query.page,
        limit: query.limit,
        total,
        hasMore: skip + orderedStories.length < total,
      },
    };
  }

  const orderBy: Prisma.StoryOrderByWithRelationInput[] =
    query.sort === 'popular'
      ? [{ likes: { _count: 'desc' } }, { createdAt: 'desc' }]
      : [{ createdAt: 'desc' }];

  const [total, rows] = await Promise.all([
    prisma.story.count({ where }),
    prisma.story.findMany({
      where,
      orderBy,
      skip,
      take: query.limit,
      select: STORY_PUBLIC_SELECT,
    }),
  ]);

  return {
    stories: rows.map((row) => formatPublicStory(row)),
    meta: {
      page: query.page,
      limit: query.limit,
      total,
      hasMore: skip + rows.length < total,
    },
  };
}

export async function getMapPins(query: MapPinsQuery) {
  const where = buildStoryWhere(query);

  const rows = await prisma.story.findMany({
    where,
    take: 200,
    orderBy: { createdAt: 'desc' },
    select: {
      id: true,
      title: true,
      locationName: true,
      locationPrivacy: true,
      displayLat: true,
      displayLng: true,
      category: {
        select: {
          id: true,
          slug: true,
          nameId: true,
          nameEn: true,
          colorHex: true,
          iconName: true,
        },
      },
      author: {
        select: {
          id: true,
          username: true,
          name: true,
        },
      },
      photos: {
        orderBy: { sortOrder: 'asc' },
        take: 1,
        select: {
          imageUrl: true,
        },
      },
    },
  });

  return rows.map((row) => ({
    id: row.id,
    title: row.title,
    locationName: row.locationName,
    locationPrivacy: row.locationPrivacy,
    displayLat: row.displayLat,
    displayLng: row.displayLng,
    thumbnailUrl: row.photos[0]?.imageUrl ?? null,
    category: row.category,
    author: row.author,
  }));
}

export async function getStoryById(
  storyId: string,
  viewer?: { userId: string; role: UserRole },
) {
  const story = await prisma.story.findUnique({
    where: { id: storyId },
    select: STORY_PUBLIC_SELECT,
  });

  if (!story || (story.isHidden && viewer?.role !== UserRole.ADMIN)) {
    throw new AppError(404, 'STORY_NOT_FOUND', 'Story not found');
  }

  let viewerFlags: { isLiked: boolean; isBookmarked: boolean } | undefined;
  if (viewer?.role === UserRole.USER) {
    const [like, bookmark] = await Promise.all([
      prisma.like.findUnique({
        where: { userId_storyId: { userId: viewer.userId, storyId } },
        select: { storyId: true },
      }),
      prisma.bookmark.findUnique({
        where: { userId_storyId: { userId: viewer.userId, storyId } },
        select: { storyId: true },
      }),
    ]);
    viewerFlags = {
      isLiked: Boolean(like),
      isBookmarked: Boolean(bookmark),
    };
  }

  return formatPublicStory(story, viewerFlags);
}

export async function createStory(
  authorId: string,
  input: CreateStoryInput,
  files: Express.Multer.File[],
) {
  if (input.clientTempId) {
    const existing = await prisma.story.findUnique({
      where: { clientTempId: input.clientTempId },
      select: STORY_PUBLIC_SELECT,
    });
    if (existing) {
      if (existing.author.id !== authorId) {
        throw new AppError(409, 'CLIENT_TEMP_ID_CONFLICT', 'Duplicate clientTempId');
      }
      return { story: formatPublicStory(existing), isDuplicate: true };
    }
  }

  if (!files || files.length < 1 || files.length > 5) {
    throw new AppError(400, 'INVALID_PHOTO_COUNT', 'A story must have between 1 and 5 photos');
  }

  const category = await prisma.category.findUnique({
    where: { id: input.categoryId },
    select: { id: true, isActive: true },
  });
  if (!category || !category.isActive) {
    throw new AppError(400, 'INVALID_CATEGORY', 'Selected category is invalid or inactive');
  }

  const uploadedPhotos: UploadedImageResult[] = [];
  try {
    const results = await Promise.all(
      files.map((file) => uploadImageBuffer(file.buffer, 'storymapapp/stories')),
    );
    uploadedPhotos.push(...results);

    const safeCoverIndex =
      input.coverIndex >= 0 && input.coverIndex < uploadedPhotos.length ? input.coverIndex : 0;

    let nextOrder = 1;
    const photosData = uploadedPhotos.map((photo, index) => ({
      imageUrl: photo.imageUrl,
      cloudinaryPublicId: photo.publicId,
      sortOrder: index === safeCoverIndex ? 0 : nextOrder++,
    }));

    const { displayLat, displayLng } = computeDisplayCoordinates(
      input.exactLat,
      input.exactLng,
      input.locationPrivacy,
    );

    const created = await prisma.story.create({
      data: {
        clientTempId: input.clientTempId,
        authorId,
        categoryId: input.categoryId,
        title: input.title,
        content: input.content,
        locationName: input.locationName,
        locationPrivacy: input.locationPrivacy,
        exactLat: input.exactLat,
        exactLng: input.exactLng,
        displayLat,
        displayLng,
        photos: {
          create: photosData,
        },
      },
      select: STORY_PUBLIC_SELECT,
    });

    return { story: formatPublicStory(created), isDuplicate: false };
  } catch (err) {
    if (uploadedPhotos.length > 0) {
      await Promise.allSettled(uploadedPhotos.map((photo) => destroyImage(photo.publicId)));
    }
    throw err;
  }
}

export async function updateStory(
  storyId: string,
  userId: string,
  input: UpdateStoryInput,
  files: Express.Multer.File[],
) {
  const existing = await prisma.story.findUnique({
    where: { id: storyId },
    select: {
      id: true,
      authorId: true,
      locationPrivacy: true,
      exactLat: true,
      exactLng: true,
      photos: {
        orderBy: { sortOrder: 'asc' },
        select: {
          id: true,
          cloudinaryPublicId: true,
          sortOrder: true,
        },
      },
    },
  });

  if (!existing) {
    throw new AppError(404, 'STORY_NOT_FOUND', 'Story not found');
  }
  if (existing.authorId !== userId) {
    throw new AppError(403, 'FORBIDDEN', 'You can only edit your own stories');
  }

  if (input.categoryId) {
    const category = await prisma.category.findUnique({
      where: { id: input.categoryId },
      select: { id: true, isActive: true },
    });
    if (!category || !category.isActive) {
      throw new AppError(400, 'INVALID_CATEGORY', 'Selected category is invalid or inactive');
    }
  }

  const keepSet = input.keepPhotoIds
    ? new Set(input.keepPhotoIds)
    : new Set(existing.photos.map((photo) => photo.id));

  const keptPhotos = existing.photos.filter((photo) => keepSet.has(photo.id));
  const removedPhotos = existing.photos.filter((photo) => !keepSet.has(photo.id));
  const newFiles = files ?? [];
  const totalPhotoCount = keptPhotos.length + newFiles.length;

  if (totalPhotoCount < 1 || totalPhotoCount > 5) {
    throw new AppError(400, 'INVALID_PHOTO_COUNT', 'A story must have between 1 and 5 photos');
  }

  const uploadedPhotos: UploadedImageResult[] = [];
  try {
    if (newFiles.length > 0) {
      const results = await Promise.all(
        newFiles.map((file) => uploadImageBuffer(file.buffer, 'storymapapp/stories')),
      );
      uploadedPhotos.push(...results);
    }

    const nextExactLat = input.exactLat ?? existing.exactLat;
    const nextExactLng = input.exactLng ?? existing.exactLng;
    const nextPrivacy = input.locationPrivacy ?? existing.locationPrivacy;
    const shouldRecomputeCoords =
      input.exactLat !== undefined ||
      input.exactLng !== undefined ||
      input.locationPrivacy !== undefined;

    const coords = shouldRecomputeCoords
      ? computeDisplayCoordinates(nextExactLat, nextExactLng, nextPrivacy)
      : undefined;

    const updated = await prisma.$transaction(async (tx) => {
      if (removedPhotos.length > 0) {
        await tx.storyPhoto.deleteMany({
          where: { id: { in: removedPhotos.map((photo) => photo.id) } },
        });
      }

      const createdNewPhotos = await Promise.all(
        uploadedPhotos.map((photo, index) =>
          tx.storyPhoto.create({
            data: {
              storyId,
              imageUrl: photo.imageUrl,
              cloudinaryPublicId: photo.publicId,
              sortOrder: keptPhotos.length + index,
            },
            select: { id: true },
          }),
        ),
      );

      const allPhotoIds = [...keptPhotos.map((p) => p.id), ...createdNewPhotos.map((p) => p.id)];
      const coverId =
        input.coverPhotoId && allPhotoIds.includes(input.coverPhotoId)
          ? input.coverPhotoId
          : allPhotoIds[0];

      let sortCursor = 1;
      await Promise.all(
        allPhotoIds.map((photoId) =>
          tx.storyPhoto.update({
            where: { id: photoId },
            data: { sortOrder: photoId === coverId ? 0 : sortCursor++ },
          }),
        ),
      );

      return tx.story.update({
        where: { id: storyId },
        data: {
          ...(input.title !== undefined ? { title: input.title } : {}),
          ...(input.content !== undefined ? { content: input.content } : {}),
          ...(input.categoryId !== undefined ? { categoryId: input.categoryId } : {}),
          ...(input.locationName !== undefined ? { locationName: input.locationName } : {}),
          ...(input.locationPrivacy !== undefined
            ? { locationPrivacy: input.locationPrivacy }
            : {}),
          ...(input.exactLat !== undefined ? { exactLat: input.exactLat } : {}),
          ...(input.exactLng !== undefined ? { exactLng: input.exactLng } : {}),
          ...(coords
            ? { displayLat: coords.displayLat, displayLng: coords.displayLng }
            : {}),
        },
        select: STORY_PUBLIC_SELECT,
      });
    });

    if (removedPhotos.length > 0) {
      await Promise.allSettled(
        removedPhotos.map((photo) => destroyImage(photo.cloudinaryPublicId)),
      );
    }

    return formatPublicStory(updated);
  } catch (err) {
    if (uploadedPhotos.length > 0) {
      await Promise.allSettled(uploadedPhotos.map((photo) => destroyImage(photo.publicId)));
    }
    throw err;
  }
}

export async function deleteStory(storyId: string, userId: string, role: UserRole): Promise<void> {
  const existing = await prisma.story.findUnique({
    where: { id: storyId },
    select: {
      id: true,
      authorId: true,
      photos: {
        select: {
          cloudinaryPublicId: true,
        },
      },
    },
  });

  if (!existing) {
    throw new AppError(404, 'STORY_NOT_FOUND', 'Story not found');
  }

  if (role !== UserRole.ADMIN && existing.authorId !== userId) {
    throw new AppError(403, 'FORBIDDEN', 'You can only delete your own stories');
  }

  await prisma.story.delete({ where: { id: storyId } });

  if (existing.photos.length > 0) {
    await Promise.allSettled(
      existing.photos.map((photo) => destroyImage(photo.cloudinaryPublicId)),
    );
  }
}
