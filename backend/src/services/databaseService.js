const fs = require('fs');
const path = require('path');
const logger = require('./logger');

let sql = null;
let writeQueue = Promise.resolve();
let lastWriteError = null;

function createClient() {
  const postgresModule = require('postgres');
  const postgres = postgresModule.default || postgresModule;
  return postgres(process.env.DATABASE_URL, {
    max: 5,
    idle_timeout: 20,
    connect_timeout: 10,
    prepare: false,
  });
}

async function runMigrations() {
  await sql`CREATE TABLE IF NOT EXISTS schema_migrations (
    version text PRIMARY KEY,
    applied_at timestamptz NOT NULL DEFAULT now()
  )`;

  const directory = path.join(__dirname, '..', '..', 'migrations');
  const files = fs.readdirSync(directory).filter((name) => name.endsWith('.sql')).sort();

  for (const file of files) {
    const applied = await sql`SELECT version FROM schema_migrations WHERE version = ${file}`;
    if (applied.length) continue;

    const source = fs.readFileSync(path.join(directory, file), 'utf8');
    const statements = source.split(';').map((statement) => statement.trim()).filter(Boolean);
    await sql.begin(async (transaction) => {
      for (const statement of statements) await transaction.unsafe(statement);
      await transaction`INSERT INTO schema_migrations (version) VALUES (${file})`;
    });
    logger.info(`Applied database migration ${file}`);
  }
}

function enqueue(operation) {
  writeQueue = writeQueue.then(operation).then(() => {
    lastWriteError = null;
  }).catch((error) => {
    lastWriteError = error;
    logger.error(`Database persistence failed: ${error.message}`);
  });
  return writeQueue;
}

async function initialize() {
  if (!process.env.DATABASE_URL) return null;
  sql = createClient();
  await sql`SELECT 1`;
  await runMigrations();
  return loadSnapshot();
}

async function loadSnapshot() {
  const [comments, leads, creatorBriefs] = await Promise.all([
    sql`SELECT payload FROM comments ORDER BY timestamp ASC`,
    sql`SELECT payload FROM leads ORDER BY first_seen ASC`,
    sql`SELECT brief_id AS id, actor_user_id AS "userId", created_at AS "createdAt", topic, objective,
      duration_seconds AS duration, footage_source AS "footageSource", brief, model
      FROM creator_briefs ORDER BY created_at DESC`,
  ]);
  return {
    comments: comments.map((row) => row.payload),
    leads: leads.map((row) => row.payload),
    creatorBriefs: creatorBriefs.map((row) => ({ ...row, duration: Number(row.duration) })),
  };
}

function isEnabled() {
  return Boolean(sql);
}

function enqueueStrict(operation) {
  const result = writeQueue.then(operation);
  writeQueue = result.catch((error) => {
    lastWriteError = error;
    logger.error(`Database audit write failed: ${error.message}`);
  });
  return result;
}

function recordConsent(record) {
  if (!sql) throw new Error('Consent audit storage is unavailable.');
  return enqueueStrict(() => sql`INSERT INTO monitoring_consents
    (consent_id, actor_user_id, room_username, acknowledged_at, authorized, privacy_notice_accepted, socket_id)
    VALUES (${record.id}, ${record.userId}, ${record.username}, ${record.acknowledgedAt},
      ${record.authorized}, ${record.privacyNoticeAccepted}, ${record.socketId})`);
}

function persistComment(comment) {
  if (!sql) return Promise.resolve();
  return enqueue(() => sql`INSERT INTO comments (id, user_id, text, timestamp, payload)
    VALUES (${comment.id}, ${comment.userId}, ${comment.text}, ${comment.timestamp}, ${sql.json(comment)})
    ON CONFLICT (id) DO UPDATE SET user_id = EXCLUDED.user_id, text = EXCLUDED.text,
      timestamp = EXCLUDED.timestamp, payload = EXCLUDED.payload`);
}

function persistLead(lead) {
  if (!sql) return Promise.resolve();
  return enqueue(() => sql`INSERT INTO leads (phone_number, first_seen, last_seen, payload)
    VALUES (${lead.phoneNumber}, ${lead.firstSeen || lead.timestamp}, ${lead.lastSeen || lead.timestamp}, ${sql.json(lead)})
    ON CONFLICT (phone_number) DO UPDATE SET last_seen = EXCLUDED.last_seen, payload = EXCLUDED.payload`);
}

function persistCreatorBrief(item) {
  if (!sql) return Promise.resolve();
  return enqueueStrict(() => sql`INSERT INTO creator_briefs
    (brief_id, actor_user_id, created_at, topic, objective, duration_seconds, footage_source, brief, model)
    VALUES (${item.id}, ${item.userId}, ${item.createdAt}, ${item.topic}, ${item.objective},
      ${item.duration}, ${item.footageSource}, ${item.brief}, ${item.model})`);
}

function removeCreatorBrief(id, userId) {
  if (!sql) return Promise.resolve();
  return enqueueStrict(() => sql`DELETE FROM creator_briefs WHERE brief_id = ${id} AND actor_user_id = ${userId}`);
}

function removeLead(phoneNumber) {
  if (!sql) return Promise.resolve();
  return enqueue(() => sql`DELETE FROM leads WHERE phone_number = ${phoneNumber}`);
}

function clear(kind) {
  if (!sql) return Promise.resolve();
  if (kind === 'comments') return enqueue(() => sql`TRUNCATE TABLE comments`);
  if (kind === 'leads') return enqueue(() => sql`TRUNCATE TABLE leads`);
  return enqueue(() => sql`TRUNCATE TABLE comments, leads`);
}

async function importSnapshot(comments, leads, creatorBriefs = []) {
  if (!sql || (!comments.length && !leads.length && !creatorBriefs.length)) return;
  await sql.begin(async (transaction) => {
    for (const comment of comments) {
      await transaction`INSERT INTO comments (id, user_id, text, timestamp, payload)
        VALUES (${comment.id}, ${comment.userId}, ${comment.text}, ${comment.timestamp}, ${sql.json(comment)})
        ON CONFLICT (id) DO NOTHING`;
    }
    for (const lead of leads) {
      await transaction`INSERT INTO leads (phone_number, first_seen, last_seen, payload)
        VALUES (${lead.phoneNumber}, ${lead.firstSeen || lead.timestamp}, ${lead.lastSeen || lead.timestamp}, ${sql.json(lead)})
        ON CONFLICT (phone_number) DO NOTHING`;
    }
    for (const item of creatorBriefs) {
      await transaction`INSERT INTO creator_briefs
        (brief_id, actor_user_id, created_at, topic, objective, duration_seconds, footage_source, brief, model)
        VALUES (${item.id}, ${item.userId}, ${item.createdAt}, ${item.topic}, ${item.objective},
          ${item.duration}, ${item.footageSource}, ${item.brief}, ${item.model})
        ON CONFLICT (brief_id) DO NOTHING`;
    }
  });
}

async function flush() {
  await writeQueue;
  if (lastWriteError) {
    const error = lastWriteError;
    lastWriteError = null;
    throw error;
  }
}

async function close() {
  if (!sql) return;
  const client = sql;
  try {
    await flush();
  } finally {
    sql = null;
    await client.end({ timeout: 5 });
  }
}

function health() {
  return { enabled: isEnabled(), writeQueueHealthy: !lastWriteError };
}

module.exports = { initialize, loadSnapshot, isEnabled, recordConsent, persistComment, persistLead, persistCreatorBrief, removeCreatorBrief, removeLead, clear, importSnapshot, flush, close, health };
