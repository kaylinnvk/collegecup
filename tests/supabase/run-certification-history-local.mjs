import assert from 'node:assert/strict';
import { execFileSync, spawn } from 'node:child_process';
import { createHmac, randomBytes } from 'node:crypto';
import { readdirSync, readFileSync } from 'node:fs';
import { createServer, request } from 'node:http';
import { createRequire } from 'node:module';
import { setTimeout as delay } from 'node:timers/promises';

const require = createRequire(
  new URL('../../node_modules/.phase31-tools/package.json', import.meta.url),
);
const { Client } = require('pg');
const project = 'collegecup-local';
const runId = randomBytes(16).toString('hex');
const database = 'cc_p44_history_' + runId;
const authName = 'cc-p44-auth-' + runId;
const restName = 'cc-p44-rest-' + runId;
const dbContainer = 'supabase_db_' + project;
const authContainer = 'supabase_auth_' + project;
const restContainer = 'supabase_rest_' + project;
const dockerHost = process.env.COLLEGE_CUP_LOCAL_DOCKER_HOST;
assert(!dockerHost || dockerHost.startsWith('npipe:') || dockerHost.startsWith('unix:'));
assert(process.env.COLLEGE_CUP_LOCAL_DB_TEST_PASSWORD, 'Provide the local database test password');
const operator = new Client({
  host: '127.0.0.1',
  port: Number(process.env.COLLEGE_CUP_LOCAL_DB_TEST_PORT ?? 54322),
  user: 'postgres',
  password: process.env.COLLEGE_CUP_LOCAL_DB_TEST_PASSWORD,
  database: 'postgres',
  connectionTimeoutMillis: 5000,
});
const containers = [];
let databaseCreated = false;
let proxy;

function docker(args, input, env) {
  return execFileSync('docker', [...(dockerHost ? ['--host', dockerHost] : []), ...args], {
    encoding: 'utf8',
    input,
    env: { ...process.env, ...env },
    maxBuffer: 4 * 1024 * 1024,
    windowsHide: true,
  }).trim();
}

function describe(container) {
  return JSON.parse(docker(['inspect', container]))[0];
}

function isolatedDsn(container, variable) {
  const setting = container.Config.Env.find((value) => value.startsWith(variable + '='));
  assert(setting, 'Missing local service database configuration');
  const dsn = new URL(setting.slice(variable.length + 1));
  dsn.pathname = '/' + database;
  return dsn.href;
}

function sql(input, credentials) {
  docker(
    [
      'exec',
      '-i',
      '--user',
      'postgres',
      ...(credentials ? ['--env', 'PGPASSWORD'] : []),
      dbContainer,
      'psql',
      '-X',
      '-q',
      '-v',
      'ON_ERROR_STOP=1',
      ...(credentials ? ['-h', '127.0.0.1'] : []),
      '-U',
      credentials?.username ?? 'postgres',
      '-d',
      database,
    ],
    input,
    credentials && { PGPASSWORD: decodeURIComponent(credentials.password) },
  );
}

function launch(name, image, network, port, env) {
  // Forward settings by name so their values stay out of Docker command arguments.
  const command = [
    'run',
    '--detach',
    '--pull',
    'never',
    '--name',
    name,
    '--network',
    network,
    '-p',
    '127.0.0.1::' + port,
    ...Object.keys(env).flatMap((key) => ['--env', key]),
    image,
  ];
  docker(command, undefined, env);
  containers.push(name);
  const mapping = describe(name).NetworkSettings.Ports[port + '/tcp']?.[0];
  if (!mapping) {
    const status = describe(name).State.Status;
    throw new Error('No loopback port for ' + name + ' (' + status + ')');
  }
  assert.equal(mapping.HostIp, '127.0.0.1');
  return Number(mapping.HostPort);
}

async function waitFor(port, path) {
  for (let attempt = 0; attempt < 60; attempt += 1) {
    const response = await fetch('http://127.0.0.1:' + port + path, {
      signal: AbortSignal.timeout(1000),
    }).catch(() => null);
    if (response?.ok) return;
    await delay(250);
  }
  throw new Error('A disposable service did not become ready at ' + path);
}

function play(env) {
  return new Promise((resolve, reject) => {
    const child = spawn(
      process.execPath,
      [
        '--test',
        '--test-name-pattern',
        'official historical visibility',
        'tests/supabase/championship-certification-local.mjs',
      ],
      { stdio: 'inherit', env: { ...process.env, ...env }, windowsHide: true },
    );
    child.once('error', reject);
    child.once('exit', (code) =>
      code === 0 ? resolve() : reject(new Error('Historical test failed')),
    );
  });
}

try {
  const db = describe(dbContainer);
  const auth = describe(authContainer);
  const rest = describe(restContainer);
  const network = 'supabase_network_' + project;
  assert(db.NetworkSettings.Networks[network]);
  assert(auth.NetworkSettings.Networks[network] && rest.NetworkSettings.Networks[network]);
  await operator.connect();
  await operator.query('create database ' + database);
  databaseCreated = true;
  sql(
    'create schema extensions; grant usage on schema extensions to anon,authenticated,service_role,supabase_auth_admin;' +
      'create extension if not exists pgcrypto with schema extensions;' +
      'create extension if not exists "uuid-ossp" with schema extensions;' +
      'create schema auth; grant usage,create on schema auth to supabase_auth_admin;' +
      'grant usage on schema auth to anon,authenticated,service_role;',
  );

  const secret = randomBytes(48).toString('hex');
  const jwtBody = ['{"alg":"HS256","typ":"JWT"}', '{"role":"anon"}']
    .map((part) => Buffer.from(part).toString('base64url'))
    .join('.');
  const publicKey =
    jwtBody + '.' + createHmac('sha256', secret).update(jwtBody).digest('base64url');
  const authDsn = isolatedDsn(auth, 'GOTRUE_DB_DATABASE_URL');
  const authPort = launch(authName, auth.Config.Image, network, 9999, {
    GOTRUE_DB_DRIVER: 'postgres',
    GOTRUE_DB_DATABASE_URL: authDsn,
    GOTRUE_DB_MIGRATIONS_PATH: '/usr/local/etc/auth/migrations',
    GOTRUE_API_HOST: '0.0.0.0',
    GOTRUE_API_PORT: '9999',
    API_EXTERNAL_URL: 'http://127.0.0.1',
    GOTRUE_SITE_URL: 'http://127.0.0.1',
    GOTRUE_EXTERNAL_EMAIL_ENABLED: 'true',
    GOTRUE_MAILER_AUTOCONFIRM: 'true',
    GOTRUE_JWT_SECRET: secret,
    GOTRUE_JWT_AUD: 'authenticated',
    GOTRUE_JWT_DEFAULT_GROUP_NAME: 'authenticated',
    GOTRUE_JWT_ADMIN_ROLES: 'service_role',
  });
  await waitFor(authPort, '/health');
  const {
    rows: [{ definition }],
  } = await operator.query("select pg_get_functiondef('auth.uid()'::regprocedure) definition");
  sql('grant all on auth.users to postgres;\n' + definition + ';', new URL(authDsn));
  const migrations = new URL('../../supabase/migrations/', import.meta.url);
  for (const file of readdirSync(migrations)
    .filter((file) => file.endsWith('.sql'))
    .sort()) {
    sql(readFileSync(new URL(file, migrations), 'utf8'));
  }
  sql(readFileSync(new URL('../../supabase/seed.sql', import.meta.url), 'utf8'));
  const restPort = launch(restName, rest.Config.Image, network, 3000, {
    PGRST_DB_URI: isolatedDsn(rest, 'PGRST_DB_URI'),
    PGRST_DB_SCHEMAS: 'public',
    PGRST_DB_EXTRA_SEARCH_PATH: 'public,extensions',
    PGRST_DB_ANON_ROLE: 'anon',
    PGRST_JWT_SECRET: secret,
  });
  await waitFor(restPort, '/');
  proxy = createServer((req, res) => {
    const target = req.url.startsWith('/auth/v1/')
      ? ['auth', authPort]
      : req.url.startsWith('/rest/v1/')
        ? ['rest', restPort]
        : null;
    if (!target) {
      res.writeHead(404).end();
      return;
    }
    const [prefix, port] = target;
    const upstream = request(
      {
        hostname: '127.0.0.1',
        port,
        method: req.method,
        headers: req.headers,
        path: req.url.slice(('/' + prefix + '/v1').length),
      },
      (response) => {
        res.writeHead(response.statusCode, response.headers);
        response.pipe(res);
      },
    );
    upstream.on('error', () => res.writeHead(502).end());
    req.pipe(upstream);
  });
  await new Promise((resolve, reject) => {
    proxy.once('error', reject);
    proxy.listen(0, '127.0.0.1', resolve);
  });
  await play({
    COLLEGE_CUP_CERTIFICATION_HISTORY_DATABASE: database,
    COLLEGE_CUP_CERTIFICATION_HISTORY_URL: 'http://127.0.0.1:' + proxy.address().port,
    COLLEGE_CUP_CERTIFICATION_HISTORY_PUBLIC_KEY: publicKey,
  });
} finally {
  proxy?.close();
  const cleanupErrors = [];
  for (const container of containers.reverse()) {
    try {
      docker(['rm', '-f', container]);
    } catch (error) {
      cleanupErrors.push(error);
    }
  }
  try {
    if (databaseCreated) {
      await operator.query('drop database ' + database);
      console.log('Dropped the isolated historical fixture database.');
    }
    if (cleanupErrors.length)
      throw new AggregateError(cleanupErrors, 'Temporary service cleanup failed');
  } finally {
    await operator.end();
  }
}
