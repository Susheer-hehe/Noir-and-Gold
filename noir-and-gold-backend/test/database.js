'use strict';
const { PGlite } = require('@electric-sql/pglite');
const { PostgresService } = require('../src/database/postgres.service');

module.exports = async function testDatabase() {
  const { PGLiteSocketServer } = require('@electric-sql/pglite-socket');
  const engine = new PGlite();
  const server = new PGLiteSocketServer({ db: engine, host: '127.0.0.1', port: 0, maxConnections: 10 });
  await server.start();
  const url = 'postgresql://postgres@' + server.getServerConn() + '/postgres';
  const db = new PostgresService({ get: (key) => (key === 'database.url' ? url : false) });
  const init = db.onModuleInit.bind(db);
  const destroy = db.onModuleDestroy.bind(db);
  db.onModuleDestroy = async () => {
    await destroy();
    await server.stop();
    await engine.close();
  };
  db.migrate = db.migrate.bind(db, {});
  try {
    await init();
    db.onModuleInit = async () => {};
    return db;
  } catch (err) {
    await db.onModuleDestroy();
    throw err;
  }
};
