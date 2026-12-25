'use strict';

const fs = require('node:fs/promises');
const path = require('node:path');
const { Injectable, Logger } = require('@nestjs/common');
const { Pool } = require('pg');
const { ConfigService } = require('@nestjs/config');

class PostgresService {
  constructor(config) {
    this.logger = new Logger(PostgresService.name);
    this.pool = null;
    this.config = config;
  }

  async onModuleInit() {
    const connectionString = this.config.get('database.url');
    if (!connectionString) {
      throw new Error('DATABASE_URL must be configured. The API requires PostgreSQL.');
    }

    this.pool = new Pool({
      connectionString,
      ssl: this.config.get('database.ssl') ? { rejectUnauthorized: true } : false,
      types: {
        getTypeParser: (oid, format) =>
          oid === 1082 ? (value) => value : require('pg').types.getTypeParser(oid, format),
      },
      max: 10,
      idleTimeoutMillis: 30_000,
      connectionTimeoutMillis: 5_000,
    });
    this.pool.on('error', (error) => this.logger.error('Unexpected idle PostgreSQL client error.', error));

    await this.pool.query('SELECT 1');
    await this.migrate();
    this.logger.log('PostgreSQL connection established and migrations applied.');
  }

  async migrate(env) {
    const client = await this.pool.connect();
    try {
      await client.query('BEGIN');
      await client.query('SELECT pg_advisory_xact_lock(72419023)');
      await client.query(`
        CREATE TABLE IF NOT EXISTS schema_migrations (
          version text PRIMARY KEY,
          applied_at timestamptz NOT NULL DEFAULT now()
        )
      `);

      const migrationDirectory = path.join(process.cwd(), 'database/migrations');
      const migrations = (await fs.readdir(migrationDirectory))
        .filter((filename) => /^\d+_[a-z0-9_]+\.sql$/i.test(filename))
        .sort();

      for (const filename of migrations) {
        const version = filename.replace(/\.sql$/i, '');
        const alreadyApplied = await client.query('SELECT 1 FROM schema_migrations WHERE version = $1', [
          version,
        ]);
        if (alreadyApplied.rows.length > 0) continue;

        const migrationPath = path.join(migrationDirectory, filename);
        const sql = await fs.readFile(migrationPath, 'utf8');
        await client.query(sql);
        await client.query('INSERT INTO schema_migrations (version) VALUES ($1)', [version]);
      }
      const upgrade = await client.query(
        "INSERT INTO schema_migrations(version) VALUES ('005_staff_reviews_payments') ON CONFLICT DO NOTHING RETURNING version",
      );
      if (upgrade.rowCount) {
        await client.query(`
          ALTER TABLE users DROP CONSTRAINT users_role_check;
          ALTER TABLE users ADD CONSTRAINT users_role_check CHECK
            (role IN ('admin','member','server','host','manager','chef','sommelier'));
          ALTER TABLE staff ADD COLUMN user_id text UNIQUE REFERENCES users(id) ON DELETE SET NULL,
            ADD COLUMN zones jsonb NOT NULL DEFAULT '[]',
            ADD COLUMN shifts jsonb NOT NULL DEFAULT '[]';
          CREATE TABLE review_moderation (
            id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
            review_id uuid NOT NULL REFERENCES reviews(id),
            admin_id text NOT NULL, action text NOT NULL,
            created_at timestamptz NOT NULL DEFAULT now()
          );
          CREATE TABLE stripe_events (id text PRIMARY KEY, received_at timestamptz DEFAULT now());
          ALTER TABLE payments ADD COLUMN refund_id text UNIQUE;
        `);
      }
      const mediaUpgrade = await client.query(
        "INSERT INTO schema_migrations(version) VALUES ('006_reservation_slots_and_images') ON CONFLICT DO NOTHING RETURNING version"
      );
      if (mediaUpgrade.rowCount) {
        await client.query(`
          ALTER TABLE reservations ADD COLUMN source text NOT NULL DEFAULT 'online'
            CHECK (source IN ('online','walk-in','phone'));
          ALTER TABLE reservations DROP CONSTRAINT reservations_check;
          ALTER TABLE reservations ADD CONSTRAINT reservation_contact CHECK
            (user_id IS NOT NULL OR (guest_name IS NOT NULL AND (guest_email IS NOT NULL OR source <> 'online')));
          DROP INDEX IF EXISTS active_table_slot;
          CREATE UNIQUE INDEX active_table_slot ON reservations(table_id,reservation_date,reservation_time)
            WHERE status IN ('confirmed','seated');
          ALTER TABLE promotions ADD COLUMN banner_image_url text;
          CREATE TABLE catalog_images (
            id uuid PRIMARY KEY,
            menu_id text UNIQUE REFERENCES menu_items(id) ON DELETE CASCADE,
            promotion_id uuid UNIQUE REFERENCES promotions(id) ON DELETE CASCADE,
            mime_type text NOT NULL,
            content bytea NOT NULL,
            CHECK ((menu_id IS NULL) <> (promotion_id IS NULL))
          );
        `);
      }
      await client.query(`CREATE TABLE IF NOT EXISTS online_checkouts (
        id uuid PRIMARY KEY, kind text NOT NULL, user_id text, details jsonb NOT NULL,
        cents integer NOT NULL CHECK (cents > 0), intent_id text UNIQUE,
        status text NOT NULL DEFAULT 'pending', reference text,
        created_at timestamptz NOT NULL DEFAULT now()
      )`);
      await require('./bootstrap-data')(client, env);
      await client.query('COMMIT');
    } catch (error) {
      await client.query('ROLLBACK');
      throw error;
    } finally {
      client.release();
    }
  }

  async query(text, params) {
    if (!this.pool) throw new Error('PostgreSQL is unavailable. Configure DATABASE_URL.');
    return this.pool.query(text, params);
  }

  async transaction(callback) {
    if (!this.pool) throw new Error('PostgreSQL is unavailable. Configure DATABASE_URL.');
    const client = await this.pool.connect();
    try {
      await client.query('BEGIN');
      const result = await callback(client);
      await client.query('COMMIT');
      return result;
    } catch (error) {
      await client.query('ROLLBACK').catch(() => {});
      throw error;
    } finally {
      client.release();
    }
  }

  async onModuleDestroy() {
    if (this.pool) await this.pool.end();
  }
}

Injectable()(PostgresService);
Reflect.defineMetadata('design:paramtypes', [ConfigService], PostgresService);

module.exports = { PostgresService };
