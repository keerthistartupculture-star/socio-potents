/**
 * Starts the whole site as ONE process tree, for hosts that run a single web service (Render):
 *   - the Socio Potents server (server.js) on $PORT, which forwards /path-ai to Path AI
 *   - Path AI (path-ai/, Next.js) on an internal port, not exposed
 *   - Path AI's database setup (migrations + seed), retried until it succeeds
 * The website starts first and never waits for the database: if the database is unreachable,
 * the main site stays up and only Path AI is affected. If Path AI stops, this process exits too,
 * so the host restarts everything cleanly.
 *
 * Run with: node start.js   (after building path-ai — see DEPLOY.md)
 */

const { spawn } = require('child_process');
const dns = require('dns');
const net = require('net');
const path = require('path');

const PATH_AI_PORT = process.env.PATH_AI_PORT || '4000';
const PATH_AI_DIR = path.join(__dirname, 'path-ai');
const DB_RETRY_MS = 60 * 1000;
process.env.PATH_AI_URL = process.env.PATH_AI_URL || 'http://127.0.0.1:' + PATH_AI_PORT;

// 1. The website, straight away.
require('./server.js');

// 2. Path AI.
const nextBin = path.join(PATH_AI_DIR, 'node_modules', 'next', 'dist', 'bin', 'next');
const pathAi = spawn(process.execPath, [nextBin, 'start', '-p', PATH_AI_PORT, '-H', '127.0.0.1'], {
  cwd: PATH_AI_DIR,
  stdio: 'inherit',
  env: process.env,
});

pathAi.on('exit', function (code, signal) {
  console.error('Path AI exited (' + (signal || code) + '); stopping so the host can restart.');
  process.exit(code || 1);
});

for (const sig of ['SIGTERM', 'SIGINT']) {
  process.on(sig, function () {
    pathAi.kill(sig);
    process.exit(0);
  });
}

// 3. Database setup, in the background.
function run(cmd, args) {
  return new Promise(function (resolve) {
    const child = spawn(cmd, args, { cwd: PATH_AI_DIR, stdio: 'inherit', env: process.env });
    child.on('exit', function (code) {
      resolve(code === 0);
    });
    child.on('error', function () {
      resolve(false);
    });
  });
}

function tcpCheck(address, port) {
  return new Promise(function (resolve) {
    const socket = net.connect({ host: address, port: port, timeout: 5000 });
    socket.on('connect', function () {
      socket.destroy();
      resolve('connected');
    });
    socket.on('timeout', function () {
      socket.destroy();
      resolve('timed out');
    });
    socket.on('error', function (err) {
      resolve(err.code || err.message);
    });
  });
}

/** Says why the database can't be reached: name lookup, then a plain connection to each address.
 *  Prints only the host name and port — never the user name or password. */
async function diagnoseDatabase() {
  let host;
  let port;
  try {
    const url = new URL(process.env.DATABASE_URL || '');
    host = url.hostname;
    port = Number(url.port || 5432);
  } catch (e) {
    console.error('[db-check] DATABASE_URL is missing or is not a valid address.');
    return;
  }
  console.error('[db-check] database host: ' + host + ':' + port);
  let addresses = [];
  try {
    addresses = await dns.promises.lookup(host, { all: true });
    console.error('[db-check] name lookup: ' + addresses.map(function (a) { return a.address; }).join(', '));
  } catch (err) {
    console.error('[db-check] name lookup FAILED: ' + (err.code || err.message));
    return;
  }
  for (const a of addresses) {
    console.error('[db-check] connect to ' + a.address + ' (IPv' + a.family + '): ' + (await tcpCheck(a.address, port)));
  }
}

async function setUpDatabase() {
  for (let attempt = 1; ; attempt += 1) {
    // scripts/migrate.ts, not `prisma migrate deploy`: Prisma's own connector can't reach
    // dual-stack databases (Neon) from Render, which has no IPv6. It reads the same migrations.
    const ok = (await run('npx', ['tsx', 'scripts/migrate.ts'])) && (await run('npx', ['tsx', 'prisma/seed.ts']));
    if (ok) {
      console.log('Path AI database is ready.');
      return;
    }
    console.error('Path AI database setup failed (attempt ' + attempt + '). The website stays up; retrying in 60 seconds.');
    await diagnoseDatabase();
    await new Promise(function (r) { setTimeout(r, DB_RETRY_MS); });
  }
}

setUpDatabase();
