import type { HealthResponse } from '@procurement/shared';
import { prisma } from '../../lib/prisma.js';

async function isDatabaseUp(): Promise<boolean> {
  try {
    await prisma.$queryRaw`SELECT 1`;
    return true;
  } catch {
    return false;
  }
}

export async function checkHealth(): Promise<HealthResponse> {
  const databaseUp = await isDatabaseUp();
  return databaseUp ? { status: 'ok', database: 'up' } : { status: 'degraded', database: 'down' };
}
