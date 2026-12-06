import { logger } from '../lib/logger.js';
import { prisma } from '../lib/prisma.js';
import { seedDatabase } from './seed-runner.js';

try {
  logger.info(await seedDatabase(prisma, new Date()), 'Seed complete');
} finally {
  await prisma.$disconnect();
}
