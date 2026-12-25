import { prisma } from '../config/prisma';

export async function listActiveCategories() {
  return prisma.category.findMany({
    where: { isActive: true },
    orderBy: { nameEn: 'asc' },
    select: {
      id: true,
      slug: true,
      nameId: true,
      nameEn: true,
      colorHex: true,
      iconName: true,
      isActive: true,
    },
  });
}
