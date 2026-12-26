# Prisma and PostgreSQL setup

Run commands from the backend directory. Use Node 22.12 or later and install dependencies with `npm ci`. Installation generates Prisma Client from `prisma/schema.prisma`. The API uses one NestJS PrismaService and the PostgreSQL adapter. The adapter manages its own connection pool. No Prisma account is needed.

1. Create a PostgreSQL database called `noir_and_gold` or use an existing empty database. The application role needs permission to create and alter objects in its schema.
2. Copy `.env.example` to `.env` if needed. Set `JWT_SECRET` and `DATABASE_URL`. Use a URL such as `postgresql://username:encoded_password@localhost:5432/noir_and_gold`. Set `DATABASE_SSL=true` for a server using trusted TLS. Keep credentials out of Git.
3. To provision an administrator, set both `ADMIN_EMAIL` and `ADMIN_PASSWORD`. Existing users are never promoted or given a new password by startup. Leave `SEED_DEMO_USERS=false` for persistent databases.
4. Run `npm run build` and `npm start`. Keep the database/migrations directory alongside dist. Startup connects, runs pending SQL migrations in a transaction, and seeds empty catalog tables once. Look for the PostgreSQL connection and migration message before using the API.

Keep schema changes in numbered SQL files in `database/migrations`. This preserves existing migration history, PostgreSQL checks, generated columns and partial indexes. Apply new files on a development database by starting the API. Run `npx prisma db pull`, review the schema diff, then run `npm run prisma:generate` and restart the API. Avoid mixing this migration history with Prisma Migrate or db push.

Migration history is stored in `schema_migrations`. An existing nonempty `application_state` snapshot stops startup to prevent silently ignoring legacy data. No snapshot import is performed.

## Local Windows installation

On the configured development machine, PostgreSQL is installed under the ignored .local-pg directory. Its data is kept there across restarts. Keep this directory and .env private. The server listens on 127.0.0.1 port 55432. The application uses the noir_app role and noir_and_gold database.

After a reboot, run `npm run db:start` before starting the API. Use `npm run db:stop` after stopping the API. These two scripts require the project-local Windows binaries.

Run `npm run test:http` with the local database running. It starts a separate loopback API on a temporary port, uses a new random schema and removes the schema afterwards. The payment provider and email delivery are disabled for the run.

## Checks

Run `npm test -- --runInBand` and `npm run test:e2e -- --runInBand`. Tests use a temporary PGlite database on a loopback socket through the same Prisma service. They do not use the configured database. They cover SQL and API behavior. A separate PostgreSQL server is needed to verify deployment credentials, TLS, persistence across server restarts and concurrency between independent database sessions.
