import request from 'supertest';
import { afterAll, beforeEach, describe, expect, it, vi } from 'vitest';

const { uploadImageBufferMock, destroyImageMock } = vi.hoisted(() => {
  let counter = 0;
  return {
    uploadImageBufferMock: vi.fn().mockImplementation(async () => {
      counter += 1;
      return {
        imageUrl: `https://res.cloudinary.com/demo/image/upload/v1/story_${counter}.webp`,
        publicId: `storymapapp/stories/story_${counter}`,
      };
    }),
    destroyImageMock: vi.fn().mockResolvedValue(undefined),
  };
});

vi.mock('../src/config/cloudinary', () => ({
  uploadImageBuffer: uploadImageBufferMock,
  destroyImage: destroyImageMock,
}));

import app from '../src/app';
import { prisma } from '../src/config/prisma';

const USER_1_EMAIL = 'story_user1@example.com';
const USER_2_EMAIL = 'story_user2@example.com';
const TEST_PASSWORD = 'Password123!';

function haversineKm(lat1: number, lng1: number, lat2: number, lng2: number): number {
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const dLat = toRad(lat2 - lat1);
  const dLng = toRad(lng2 - lng1);
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLng / 2) ** 2;
  return 6371 * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

async function cleanupTestData() {
  await prisma.story.deleteMany({
    where: {
      author: {
        email: { in: [USER_1_EMAIL, USER_2_EMAIL] },
      },
    },
  });
  await prisma.user.deleteMany({
    where: {
      email: { in: [USER_1_EMAIL, USER_2_EMAIL] },
    },
  });
}

async function registerAndLogin(name: string, username: string, email: string) {
  await request(app).post('/api/v1/auth/register').send({
    name,
    username,
    email,
    password: TEST_PASSWORD,
  });
  const loginRes = await request(app).post('/api/v1/auth/login').send({
    identifier: email,
    password: TEST_PASSWORD,
  });
  return {
    token: loginRes.body.data.token as string,
    userId: loginRes.body.data.user.id as string,
  };
}

describe('Categories & Stories CRUD API', () => {
  beforeEach(async () => {
    vi.clearAllMocks();
    await cleanupTestData();
  });

  afterAll(async () => {
    await cleanupTestData();
    await prisma.$disconnect();
  });

  it('lists 7 active seeded categories via GET /api/v1/categories', async () => {
    const res = await request(app).get('/api/v1/categories');
    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
    expect(res.body.data.categories).toHaveLength(7);
  });

  it('rejects ADMIN (403) and invalid payloads (0 photos, >5 photos, >3000 chars) on POST /stories', async () => {
    const adminEmail = process.env.SEED_ADMIN_EMAIL || 'admin@storymapapp.local';
    const adminPassword = process.env.SEED_ADMIN_PASSWORD || 'Admin123!';
    const adminLogin = await request(app).post('/api/v1/auth/login').send({
      identifier: adminEmail,
      password: adminPassword,
    });
    const adminToken = adminLogin.body.data.token as string;

    const category = await prisma.category.findFirstOrThrow({ where: { slug: 'travel' } });
    const tinyPng = Buffer.from('fake-image-bytes');

    const adminRes = await request(app)
      .post('/api/v1/stories')
      .set('Authorization', `Bearer ${adminToken}`)
      .field('title', 'Admin attempt')
      .field('content', 'Admin cannot post stories')
      .field('categoryId', category.id)
      .field('locationName', 'Jakarta')
      .field('exactLat', '-6.2')
      .field('exactLng', '106.8')
      .attach('photos', tinyPng, { filename: 'photo1.webp', contentType: 'image/webp' });
    expect(adminRes.status).toBe(403);

    const { token: userToken } = await registerAndLogin('User One', 'story_u1', USER_1_EMAIL);

    // 0 photos
    const noPhotoRes = await request(app)
      .post('/api/v1/stories')
      .set('Authorization', `Bearer ${userToken}`)
      .field('title', 'No photo story')
      .field('content', 'Valid content')
      .field('categoryId', category.id)
      .field('locationName', 'Bandung')
      .field('exactLat', '-6.9')
      .field('exactLng', '107.6');
    expect(noPhotoRes.status).toBe(400);

    // > 3000 chars
    const longContentRes = await request(app)
      .post('/api/v1/stories')
      .set('Authorization', `Bearer ${userToken}`)
      .field('title', 'Too long')
      .field('content', 'a'.repeat(3001))
      .field('categoryId', category.id)
      .field('locationName', 'Bandung')
      .field('exactLat', '-6.9')
      .field('exactLng', '107.6')
      .attach('photos', tinyPng, { filename: 'photo1.webp', contentType: 'image/webp' });
    expect(longContentRes.status).toBe(400);

    // > 5 photos
    const reqTooMany = request(app)
      .post('/api/v1/stories')
      .set('Authorization', `Bearer ${userToken}`)
      .field('title', 'Too many photos')
      .field('content', 'Valid content')
      .field('categoryId', category.id)
      .field('locationName', 'Bandung')
      .field('exactLat', '-6.9')
      .field('exactLng', '107.6');
    for (let i = 0; i < 6; i += 1) {
      reqTooMany.attach('photos', tinyPng, { filename: `p${i}.webp`, contentType: 'image/webp' });
    }
    const tooManyRes = await reqTooMany;
    expect(tooManyRes.status).toBe(400);
    expect(tooManyRes.body.error.code).toBe('TOO_MANY_FILES');
  });

  it('fuzzes APPROXIMATE coordinates, hides exactLat/exactLng in all public endpoints, and enforces clientTempId idempotency', async () => {
    const { token: userToken } = await registerAndLogin('User One', 'story_u1', USER_1_EMAIL);
    const category = await prisma.category.findFirstOrThrow({ where: { slug: 'nature' } });
    const tinyPng = Buffer.from('fake-image-bytes');

    const exactLat = -6.2088;
    const exactLng = 106.8456;
    const clientTempId = 'temp-uuid-12345';

    const createRes = await request(app)
      .post('/api/v1/stories')
      .set('Authorization', `Bearer ${userToken}`)
      .field('title', 'Hidden Waterfall')
      .field('content', 'A quiet morning by the waterfall.')
      .field('categoryId', category.id)
      .field('locationName', 'Bogor')
      .field('locationPrivacy', 'APPROXIMATE')
      .field('exactLat', String(exactLat))
      .field('exactLng', String(exactLng))
      .field('coverIndex', '1')
      .field('clientTempId', clientTempId)
      .attach('photos', tinyPng, { filename: 'p0.webp', contentType: 'image/webp' })
      .attach('photos', tinyPng, { filename: 'p1.webp', contentType: 'image/webp' });

    expect(createRes.status).toBe(201);
    const createdStory = createRes.body.data.story;
    expect(createdStory.exactLat).toBeUndefined();
    expect(createdStory.exactLng).toBeUndefined();
    expect(createdStory.photos).toHaveLength(2);
    expect(createdStory.photos[0].sortOrder).toBe(0);

    const distKm = haversineKm(
      exactLat,
      exactLng,
      createdStory.displayLat as number,
      createdStory.displayLng as number,
    );
    expect(distKm).toBeGreaterThanOrEqual(1.4);
    expect(distKm).toBeLessThanOrEqual(3.1);
    expect(uploadImageBufferMock).toHaveBeenCalledTimes(2);

    // Idempotent retry with same clientTempId returns 200 OK without re-uploading
    const retryRes = await request(app)
      .post('/api/v1/stories')
      .set('Authorization', `Bearer ${userToken}`)
      .field('title', 'Hidden Waterfall')
      .field('content', 'A quiet morning by the waterfall.')
      .field('categoryId', category.id)
      .field('locationName', 'Bogor')
      .field('locationPrivacy', 'APPROXIMATE')
      .field('exactLat', String(exactLat))
      .field('exactLng', String(exactLng))
      .field('clientTempId', clientTempId)
      .attach('photos', tinyPng, { filename: 'p0.webp', contentType: 'image/webp' });

    expect(retryRes.status).toBe(200);
    expect(retryRes.body.data.story.id).toBe(createdStory.id);
    expect(uploadImageBufferMock).toHaveBeenCalledTimes(2);

    // Public endpoints never leak exactLat/exactLng
    const listRes = await request(app).get('/api/v1/stories');
    expect(listRes.status).toBe(200);
    expect(listRes.body.data[0].exactLat).toBeUndefined();
    expect(listRes.body.data[0].exactLng).toBeUndefined();

    const pinsRes = await request(app).get('/api/v1/stories/map-pins');
    expect(pinsRes.status).toBe(200);
    expect(pinsRes.body.data.pins[0].exactLat).toBeUndefined();
    expect(pinsRes.body.data.pins[0].exactLng).toBeUndefined();

    const detailRes = await request(app).get(`/api/v1/stories/${createdStory.id}`);
    expect(detailRes.status).toBe(200);
    expect(detailRes.body.data.story.exactLat).toBeUndefined();
    expect(detailRes.body.data.story.exactLng).toBeUndefined();
  });

  it('supports bounds/search/category filters, latest/trending/popular sorting, owner PATCH, and DELETE with Cloudinary cleanup', async () => {
    const { token: u1Token, userId: u1Id } = await registerAndLogin(
      'User One',
      'story_u1',
      USER_1_EMAIL,
    );
    const { token: u2Token, userId: u2Id } = await registerAndLogin(
      'User Two',
      'story_u2',
      USER_2_EMAIL,
    );

    const travel = await prisma.category.findFirstOrThrow({ where: { slug: 'travel' } });
    const culinary = await prisma.category.findFirstOrThrow({ where: { slug: 'culinary' } });
    const tinyPng = Buffer.from('fake-image-bytes');

    // Create 2 stories: s1 (Jakarta, travel) and s2 (Tokyo, culinary)
    const s1Res = await request(app)
      .post('/api/v1/stories')
      .set('Authorization', `Bearer ${u1Token}`)
      .field('title', 'Morning Coffee in Jakarta')
      .field('content', 'Great espresso.')
      .field('categoryId', travel.id)
      .field('locationName', 'Jakarta')
      .field('exactLat', '-6.2')
      .field('exactLng', '106.8')
      .attach('photos', tinyPng, { filename: 's1.webp', contentType: 'image/webp' });
    const s1Id = s1Res.body.data.story.id as string;

    const s2Res = await request(app)
      .post('/api/v1/stories')
      .set('Authorization', `Bearer ${u1Token}`)
      .field('title', 'Ramen Night in Tokyo')
      .field('content', 'Rich broth.')
      .field('categoryId', culinary.id)
      .field('locationName', 'Tokyo')
      .field('exactLat', '35.67')
      .field('exactLng', '139.65')
      .attach('photos', tinyPng, { filename: 's2.webp', contentType: 'image/webp' });
    const s2Id = s2Res.body.data.story.id as string;

    // Seed likes: s1 has 2 old likes (>30 days), s2 has 1 recent like (within 30 days)
    const oldDate = new Date(Date.now() - 45 * 24 * 60 * 60 * 1000);
    await prisma.like.createMany({
      data: [
        { userId: u1Id, storyId: s1Id, createdAt: oldDate },
        { userId: u2Id, storyId: s1Id, createdAt: oldDate },
        { userId: u2Id, storyId: s2Id, createdAt: new Date() },
      ],
    });

    // Popular: s1 (2 likes) before s2 (1 like)
    const popularRes = await request(app).get('/api/v1/stories?sort=popular');
    expect(popularRes.status).toBe(200);
    expect(popularRes.body.data.map((s: { id: string }) => s.id)).toEqual([s1Id, s2Id]);

    // Trending (30 days): s2 (1 recent like) before s1 (0 recent likes)
    const trendingRes = await request(app).get('/api/v1/stories?sort=trending');
    expect(trendingRes.status).toBe(200);
    expect(trendingRes.body.data.map((s: { id: string }) => s.id)).toEqual([s2Id, s1Id]);

    // Bounds filter around Jakarta only
    const boundsRes = await request(app).get('/api/v1/stories?bounds=-7,106,-5,108');
    expect(boundsRes.status).toBe(200);
    expect(boundsRes.body.data).toHaveLength(1);
    expect(boundsRes.body.data[0].id).toBe(s1Id);

    // Search + category filter
    const searchRes = await request(app).get('/api/v1/stories?search=ramen&category=culinary');
    expect(searchRes.status).toBe(200);
    expect(searchRes.body.data).toHaveLength(1);
    expect(searchRes.body.data[0].id).toBe(s2Id);

    // Non-owner PATCH rejected 403
    const forbiddenPatch = await request(app)
      .patch(`/api/v1/stories/${s1Id}`)
      .set('Authorization', `Bearer ${u2Token}`)
      .field('title', 'Hacked title');
    expect(forbiddenPatch.status).toBe(403);

    // Owner PATCH succeeds
    const ownerPatch = await request(app)
      .patch(`/api/v1/stories/${s1Id}`)
      .set('Authorization', `Bearer ${u1Token}`)
      .field('title', 'Updated Jakarta Coffee');
    expect(ownerPatch.status).toBe(200);
    expect(ownerPatch.body.data.story.title).toBe('Updated Jakarta Coffee');

    // Owner DELETE succeeds and destroys Cloudinary photo
    const deleteRes = await request(app)
      .delete(`/api/v1/stories/${s1Id}`)
      .set('Authorization', `Bearer ${u1Token}`);
    expect(deleteRes.status).toBe(200);
    expect(destroyImageMock).toHaveBeenCalledTimes(1);
  });
});
