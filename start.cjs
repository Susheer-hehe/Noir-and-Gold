const fs = require('node:fs');
const path = require('node:path');
const { execFile, execFileSync, spawnSync } = require('node:child_process');

// Nest loads .env and locates migrations relative to the backend folder.
process.chdir(path.join(__dirname, 'noir-and-gold-backend'));
if (fs.existsSync('.env')) process.loadEnvFile('.env');
const portArg = process.argv.slice(2).find(arg => arg.startsWith('--port='));
if (portArg) {
  const port = Number(portArg.slice(7));
  if (!Number.isInteger(port) || port < 1 || port > 65535) throw new Error('Invalid port.');
  process.env.PORT = String(port);
}

async function startLocalDatabase() {
  const ctl = path.resolve('.local-pg/node_modules/@embedded-postgres/windows-x64/native/bin/pg_ctl.exe');
  const data = path.resolve('.local-pg/data');
  const config = path.join(data, 'postgresql.conf');
  if (process.platform !== 'win32' || !fs.existsSync(ctl) || !fs.existsSync(config)) return;
  const db = new URL(process.env.DATABASE_URL);
  const port = fs.readFileSync(config, 'utf8').match(/^port\s*=\s*(\d+)/m)?.[1];
  if (!['127.0.0.1', 'localhost'].includes(db.hostname) || !port || port !== db.port) return;
  // A running Windows service may be reachable even when pg_ctl cannot see its PID.
  const listening = await new Promise(resolve => {
    const socket = require('node:net').connect(Number(port), db.hostname);
    const finish = ok => { socket.destroy(); resolve(ok); };
    socket.once('connect', () => finish(true));
    socket.once('error', () => finish(false));
    socket.setTimeout(2000, () => finish(false));
  });
  if (listening) return;
  const status = spawnSync(ctl, ['-D', data, 'status'], { windowsHide: true });
  if (status.status === 0) return;
  if (status.status !== 3) throw status.error || new Error('Could not check local PostgreSQL status.');
  const log = path.resolve('.local-pg', `server-${Date.now()}.log`);
  execFileSync(ctl, ['-D', data, '-l', log, '-w', '-t', '120', 'start'],
    { stdio: 'ignore', windowsHide: true });
}

function backendChanged(startedAt) {
  if (!Number.isFinite(startedAt)) return true;
  const files = fs.readdirSync('src', { recursive: true })
    .filter(file => file.endsWith('.js') && !file.endsWith('.spec.js'))
    .map(file => path.join('src', file));
  files.push('.env', 'package.json');
  return files.some(file => fs.existsSync(file) && fs.statSync(file).mtimeMs > startedAt);
}

async function start() {
  if (!process.env.DATABASE_URL) throw new Error('Set DATABASE_URL in noir-and-gold-backend/.env.');
  const port = Number(process.env.PORT) || 3000;
  const url = 'http://127.0.0.1:' + port;
  const existing = await fetch(url + '/api/health', {signal: AbortSignal.timeout(2000)})
    .then(r => r.json()).catch(() => null);
  if (existing?.data?.application === 'NOIR & GOLD API') {
    if (backendChanged(existing.data.startedAt)) {
      throw new Error(
        'An older Noir & Gold backend is still running on port ' + port +
        '. Stop it with Ctrl+C in its original terminal, then run npm start again.',
      );
    }
    openApp(url);
    return;
  }
  await startLocalDatabase();
  const { bootstrap } = require('./noir-and-gold-backend/src/main');
  const app = await bootstrap();
  openApp(await app.getUrl());
  return app;
}

function openApp(url) {
  console.log('Noir & Gold is running at', url);
  if (process.platform === 'win32' && process.argv.includes('--open')) {
    execFile('rundll32.exe', ['url.dll,FileProtocolHandler', url], { windowsHide: true },
      error => { if (error) console.log('Open this address in your browser:', url); });
  }
}

module.exports = { start };
if (require.main === module) start().catch(error => {
  console.error(error.message);
  process.exitCode = 1;
});
