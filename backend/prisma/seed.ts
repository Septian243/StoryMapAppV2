import 'dotenv/config';
import bcrypt from 'bcryptjs';
import { PrismaClient, UserRole } from '@prisma/client';

const prisma = new PrismaClient();

const DEFAULT_CATEGORIES = [
  {
    slug: 'travel',
    nameId: 'Perjalanan',
    nameEn: 'Travel',
    colorHex: '#3A7359',
    iconName: 'compass',
  },
  {
    slug: 'culinary',
    nameId: 'Kuliner',
    nameEn: 'Culinary',
    colorHex: '#C85A32',
    iconName: 'utensils',
  },
  {
    slug: 'nature',
    nameId: 'Alam',
    nameEn: 'Nature',
    colorHex: '#3B7A57',
    iconName: 'trees',
  },
  {
    slug: 'culture',
    nameId: 'Budaya',
    nameEn: 'Culture',
    colorHex: '#8C4A6E',
    iconName: 'landmark',
  },
  {
    slug: 'history',
    nameId: 'Sejarah',
    nameEn: 'History',
    colorHex: '#9A7036',
    iconName: 'scroll-text',
  },
  {
    slug: 'hidden-gem',
    nameId: 'Hidden Gem',
    nameEn: 'Hidden Gem',
    colorHex: '#3A6EA5',
    iconName: 'gem',
  },
  {
    slug: 'local-stories',
    nameId: 'Kisah Lokal',
    nameEn: 'Local Stories',
    colorHex: '#6B5B95',
    iconName: 'book-open',
  },
] as const;

async function main(): Promise<void> {
  for (const category of DEFAULT_CATEGORIES) {
    await prisma.category.upsert({
      where: { slug: category.slug },
      update: {
        nameId: category.nameId,
        nameEn: category.nameEn,
        colorHex: category.colorHex,
        iconName: category.iconName,
        isActive: true,
      },
      create: {
        slug: category.slug,
        nameId: category.nameId,
        nameEn: category.nameEn,
        colorHex: category.colorHex,
        iconName: category.iconName,
        isActive: true,
      },
    });
  }

  const adminEmail = process.env.SEED_ADMIN_EMAIL || 'admin@storymapapp.local';
  const adminUsername = process.env.SEED_ADMIN_USERNAME || 'admin';
  const adminName = process.env.SEED_ADMIN_NAME || 'StoryMap Admin';
  const adminPassword = process.env.SEED_ADMIN_PASSWORD || 'Admin123!';
  const passwordHash = await bcrypt.hash(adminPassword, 10);

  await prisma.user.upsert({
    where: { email: adminEmail },
    update: {
      username: adminUsername,
      name: adminName,
      passwordHash,
      role: UserRole.ADMIN,
    },
    create: {
      email: adminEmail,
      username: adminUsername,
      name: adminName,
      passwordHash,
      role: UserRole.ADMIN,
    },
  });

  console.log('Database seeded: 7 default categories and initial ADMIN user.');
}

main()
  .catch((error: unknown) => {
    console.error('Failed to seed database:', error);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
