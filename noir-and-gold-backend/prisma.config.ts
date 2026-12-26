import { defineConfig } from 'prisma/config';

if (!process.env.DATABASE_URL && require('node:fs').existsSync('.env')) {
  process.loadEnvFile('.env');
}

export default defineConfig({
  schema: 'prisma/schema.prisma',
  datasource: { url: process.env.DATABASE_URL },
});
