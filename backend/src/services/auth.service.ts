import crypto from 'crypto';
import bcrypt from 'bcryptjs';
import jwt, { type SignOptions } from 'jsonwebtoken';
import { UserRole } from '@prisma/client';
import { env } from '../config/env';
import { sendPasswordResetEmail } from '../config/mailer';
import { prisma } from '../config/prisma';
import { AppError } from '../middlewares/error.middleware';
import type {
  ForgotPasswordInput,
  LoginInput,
  RegisterInput,
  ResetPasswordInput,
} from '../validators/auth.validator';

export interface PublicAuthUser {
  id: string;
  username: string;
  email: string;
  name: string;
  bio: string | null;
  avatarUrl: string | null;
  role: UserRole;
  createdAt: Date;
}

const USER_PUBLIC_SELECT = {
  id: true,
  username: true,
  email: true,
  name: true,
  bio: true,
  avatarUrl: true,
  role: true,
  createdAt: true,
} as const;

function hashResetToken(rawToken: string): string {
  return crypto.createHash('sha256').update(rawToken).digest('hex');
}

function signAccessToken(userId: string, role: UserRole): string {
  const options: SignOptions = {
    subject: userId,
    expiresIn: env.JWT_EXPIRES_IN as SignOptions['expiresIn'],
  };
  return jwt.sign({ role }, env.JWT_SECRET, options);
}

export async function registerUser(input: RegisterInput): Promise<PublicAuthUser> {
  const normalizedEmail = input.email.toLowerCase();
  const normalizedUsername = input.username.toLowerCase();

  const existing = await prisma.user.findFirst({
    where: {
      OR: [
        { email: { equals: normalizedEmail, mode: 'insensitive' } },
        { username: { equals: normalizedUsername, mode: 'insensitive' } },
      ],
    },
    select: { email: true, username: true },
  });

  if (existing) {
    if (existing.email.toLowerCase() === normalizedEmail) {
      throw new AppError(409, 'EMAIL_ALREADY_EXISTS', 'Email is already registered');
    }
    throw new AppError(409, 'USERNAME_ALREADY_EXISTS', 'Username is already taken');
  }

  const passwordHash = await bcrypt.hash(input.password, 10);

  return prisma.user.create({
    data: {
      name: input.name,
      username: input.username,
      email: normalizedEmail,
      passwordHash,
      role: UserRole.USER,
    },
    select: USER_PUBLIC_SELECT,
  });
}

export async function loginUser(
  input: LoginInput,
): Promise<{ token: string; user: PublicAuthUser }> {
  const identifier = input.identifier.trim();

  const user = await prisma.user.findFirst({
    where: {
      OR: [
        { email: { equals: identifier, mode: 'insensitive' } },
        { username: { equals: identifier, mode: 'insensitive' } },
      ],
    },
  });

  if (!user) {
    throw new AppError(401, 'INVALID_CREDENTIALS', 'Invalid email/username or password');
  }

  const isValid = await bcrypt.compare(input.password, user.passwordHash);
  if (!isValid) {
    throw new AppError(401, 'INVALID_CREDENTIALS', 'Invalid email/username or password');
  }

  const token = signAccessToken(user.id, user.role);

  return {
    token,
    user: {
      id: user.id,
      username: user.username,
      email: user.email,
      name: user.name,
      bio: user.bio,
      avatarUrl: user.avatarUrl,
      role: user.role,
      createdAt: user.createdAt,
    },
  };
}

export async function getCurrentUser(userId: string): Promise<PublicAuthUser> {
  const user = await prisma.user.findUnique({
    where: { id: userId },
    select: USER_PUBLIC_SELECT,
  });

  if (!user) {
    throw new AppError(401, 'UNAUTHORIZED', 'User account not found');
  }

  return user;
}

export async function requestPasswordReset(input: ForgotPasswordInput): Promise<void> {
  const normalizedEmail = input.email.toLowerCase();
  const user = await prisma.user.findUnique({
    where: { email: normalizedEmail },
    select: { id: true, email: true, name: true },
  });

  if (!user) {
    return;
  }

  const rawToken = crypto.randomBytes(32).toString('hex');
  const tokenHash = hashResetToken(rawToken);
  const expiresAt = new Date(Date.now() + 30 * 60 * 1000);

  await prisma.passwordResetToken.create({
    data: {
      userId: user.id,
      tokenHash,
      expiresAt,
    },
  });

  const resetUrl = `${env.FRONTEND_URL.replace(/\/+$/, '')}/reset-password?token=${rawToken}`;
  await sendPasswordResetEmail({
    to: user.email,
    name: user.name,
    resetUrl,
  });
}

export async function resetPassword(input: ResetPasswordInput): Promise<void> {
  const tokenHash = hashResetToken(input.token);

  const record = await prisma.passwordResetToken.findUnique({
    where: { tokenHash },
    select: { id: true, userId: true, expiresAt: true, usedAt: true },
  });

  if (!record || record.usedAt !== null || record.expiresAt <= new Date()) {
    throw new AppError(400, 'INVALID_OR_EXPIRED_TOKEN', 'Reset token is invalid or has expired');
  }

  const newPasswordHash = await bcrypt.hash(input.newPassword, 10);

  await prisma.$transaction([
    prisma.user.update({
      where: { id: record.userId },
      data: { passwordHash: newPasswordHash },
    }),
    prisma.passwordResetToken.update({
      where: { id: record.id },
      data: { usedAt: new Date() },
    }),
  ]);
}
