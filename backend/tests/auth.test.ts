import { UserRole } from '@prisma/client';
import type { NextFunction, Request, Response } from 'express';
import request from 'supertest';
import { afterAll, beforeEach, describe, expect, it, vi } from 'vitest';

const { sendPasswordResetEmailMock } = vi.hoisted(() => ({
  sendPasswordResetEmailMock: vi.fn().mockResolvedValue(undefined),
}));

vi.mock('../src/config/mailer', () => ({
  sendPasswordResetEmail: sendPasswordResetEmailMock,
}));

import app from '../src/app';
import { prisma } from '../src/config/prisma';
import { AppError } from '../src/middlewares/error.middleware';
import { requireRole } from '../src/middlewares/role.middleware';

const TEST_EMAIL = 'testuser@example.com';
const TEST_USERNAME = 'testuser_01';
const TEST_PASSWORD = 'Password123!';

async function cleanupTestUsers() {
  await prisma.user.deleteMany({
    where: {
      email: {
        in: [TEST_EMAIL, 'other@example.com'],
      },
    },
  });
}

describe('Auth & Reset Password API', () => {
  beforeEach(async () => {
    vi.clearAllMocks();
    await cleanupTestUsers();
  });

  afterAll(async () => {
    await cleanupTestUsers();
    await prisma.$disconnect();
  });

  it('registers a new USER, rejects weak passwords (400), and rejects duplicate email/username (409)', async () => {
    const weakRes = await request(app).post('/api/v1/auth/register').send({
      name: 'Test User',
      username: TEST_USERNAME,
      email: TEST_EMAIL,
      password: 'weak',
    });
    expect(weakRes.status).toBe(400);
    expect(weakRes.body.success).toBe(false);
    expect(weakRes.body.error.code).toBe('VALIDATION_ERROR');

    const res = await request(app).post('/api/v1/auth/register').send({
      name: 'Test User',
      username: TEST_USERNAME,
      email: TEST_EMAIL,
      password: TEST_PASSWORD,
    });
    expect(res.status).toBe(201);
    expect(res.body.success).toBe(true);
    expect(res.body.data.user.email).toBe(TEST_EMAIL);
    expect(res.body.data.user.username).toBe(TEST_USERNAME);
    expect(res.body.data.user.role).toBe('USER');
    expect(res.body.data.user.passwordHash).toBeUndefined();

    const dupEmailRes = await request(app).post('/api/v1/auth/register').send({
      name: 'Other User',
      username: 'other_user',
      email: TEST_EMAIL,
      password: TEST_PASSWORD,
    });
    expect(dupEmailRes.status).toBe(409);
    expect(dupEmailRes.body.error.code).toBe('EMAIL_ALREADY_EXISTS');

    const dupUsernameRes = await request(app).post('/api/v1/auth/register').send({
      name: 'Other User',
      username: TEST_USERNAME,
      email: 'other@example.com',
      password: TEST_PASSWORD,
    });
    expect(dupUsernameRes.status).toBe(409);
    expect(dupUsernameRes.body.error.code).toBe('USERNAME_ALREADY_EXISTS');
  });

  it('logs in via email or username, rejects invalid credentials (401), checks /me, and logs out', async () => {
    await request(app).post('/api/v1/auth/register').send({
      name: 'Test User',
      username: TEST_USERNAME,
      email: TEST_EMAIL,
      password: TEST_PASSWORD,
    });

    const badLogin = await request(app).post('/api/v1/auth/login').send({
      identifier: TEST_EMAIL,
      password: 'WrongPassword1!',
    });
    expect(badLogin.status).toBe(401);

    const emailLogin = await request(app).post('/api/v1/auth/login').send({
      identifier: TEST_EMAIL,
      password: TEST_PASSWORD,
    });
    expect(emailLogin.status).toBe(200);
    expect(typeof emailLogin.body.data.token).toBe('string');

    const usernameLogin = await request(app).post('/api/v1/auth/login').send({
      identifier: TEST_USERNAME,
      password: TEST_PASSWORD,
    });
    expect(usernameLogin.status).toBe(200);
    const token = usernameLogin.body.data.token as string;

    const unauthMe = await request(app).get('/api/v1/auth/me');
    expect(unauthMe.status).toBe(401);

    const meRes = await request(app)
      .get('/api/v1/auth/me')
      .set('Authorization', `Bearer ${token}`);
    expect(meRes.status).toBe(200);
    expect(meRes.body.data.user.username).toBe(TEST_USERNAME);

    const logoutRes = await request(app)
      .post('/api/v1/auth/logout')
      .set('Authorization', `Bearer ${token}`);
    expect(logoutRes.status).toBe(200);
    expect(logoutRes.body.success).toBe(true);
  });

  it('handles forgot-password and reset-password flow with single-use and expiry checks', async () => {
    await request(app).post('/api/v1/auth/register').send({
      name: 'Test User',
      username: TEST_USERNAME,
      email: TEST_EMAIL,
      password: TEST_PASSWORD,
    });

    // Unregistered email still returns 200 without sending email
    const unknownForgot = await request(app).post('/api/v1/auth/forgot-password').send({
      email: 'nobody@example.com',
    });
    expect(unknownForgot.status).toBe(200);
    expect(sendPasswordResetEmailMock).not.toHaveBeenCalled();

    // Registered email triggers email with reset token
    const forgotRes = await request(app).post('/api/v1/auth/forgot-password').send({
      email: TEST_EMAIL,
    });
    expect(forgotRes.status).toBe(200);
    expect(sendPasswordResetEmailMock).toHaveBeenCalledTimes(1);

    const callArg = sendPasswordResetEmailMock.mock.calls[0]?.[0] as { resetUrl: string };
    const token = new URL(callArg.resetUrl).searchParams.get('token');
    expect(token).toBeTruthy();

    const newPassword = 'NewPassword123!';
    const resetRes = await request(app).post('/api/v1/auth/reset-password').send({
      token,
      newPassword,
    });
    expect(resetRes.status).toBe(200);

    // Reusing the same token fails with 400
    const reuseRes = await request(app).post('/api/v1/auth/reset-password').send({
      token,
      newPassword: 'AnotherPassword123!',
    });
    expect(reuseRes.status).toBe(400);
    expect(reuseRes.body.error.code).toBe('INVALID_OR_EXPIRED_TOKEN');

    // Login succeeds with the new password
    const loginRes = await request(app).post('/api/v1/auth/login').send({
      identifier: TEST_EMAIL,
      password: newPassword,
    });
    expect(loginRes.status).toBe(200);

    // Expired token is rejected with 401/400
    const userRecord = await prisma.user.findUniqueOrThrow({ where: { email: TEST_EMAIL } });
    await prisma.passwordResetToken.create({
      data: {
        userId: userRecord.id,
        tokenHash: 'expired-token-hash-test',
        expiresAt: new Date(Date.now() - 60_000),
      },
    });
    const expiredRes = await request(app).post('/api/v1/auth/reset-password').send({
      token: 'non-matching-or-expired-token',
      newPassword: 'AnotherPassword123!',
    });
    expect(expiredRes.status).toBe(400);
    expect(expiredRes.body.error.code).toBe('INVALID_OR_EXPIRED_TOKEN');
  });

  it('enforces role separation via requireRole middleware (403 on mismatched role)', () => {
    const guard = requireRole(UserRole.USER);
    const req = { user: { userId: 'admin-1', role: UserRole.ADMIN } } as Request;
    const res = {} as Response;
    const next = vi.fn();

    guard(req, res, next as unknown as NextFunction);
    expect(next).toHaveBeenCalledTimes(1);
    const err = next.mock.calls[0]?.[0] as unknown as AppError;
    expect(err).toBeInstanceOf(AppError);
    expect(err.statusCode).toBe(403);
    expect(err.code).toBe('FORBIDDEN');
  });
});
