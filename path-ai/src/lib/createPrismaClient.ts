import { PrismaClient, type Prisma } from '@prisma/client';
import { PrismaPg } from '@prisma/adapter-pg';
import { Pool } from 'pg';

/**
 * A PrismaClient whose queries travel over Node's `pg` driver instead of Prisma's built-in
 * connector. The built-in one tries only the IPv6 address of a host that has both (Neon does) and
 * gives up with P1001 on hosts without IPv6 (Render); Node tries each address until one works.
 * Encryption and certificate checks follow the address's sslmode as usual.
 */
export function createPrismaClient(
  connectionString = process.env.DATABASE_URL,
  options: Omit<Prisma.PrismaClientOptions, 'adapter' | 'datasources' | 'datasourceUrl'> = {}
): PrismaClient {
  if (!connectionString) throw new Error('DATABASE_URL is not set.');
  const pool = new Pool({ connectionString, max: 5, connectionTimeoutMillis: 15_000 });
  return new PrismaClient({ ...options, adapter: new PrismaPg(pool) });
}
