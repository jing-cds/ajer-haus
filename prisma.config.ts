// Prisma 7 reads the database address from here, not from schema.prisma.
// `prisma generate` doesn't connect, so an empty address is fine there;
// `prisma db push` / `studio` need DATABASE_URL (from .env locally, or the environment in CI).
import { defineConfig } from 'prisma/config';

try {
  process.loadEnvFile('.env');
} catch {
  /* no .env file: use the real environment */
}

export default defineConfig({
  schema: 'prisma/schema.prisma',
  datasource: { url: process.env.DATABASE_URL ?? '' },
});
