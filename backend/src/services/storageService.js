const fs = require('fs');
const path = require('path');
const { randomUUID } = require('crypto');
const config = require('../config');
const logger = require('./logger');
const database = require('./databaseService');

class JsonStore {
  constructor(filePath) {
    this.filePath = filePath;
    this.items = this._load();
    this.flushTimer = null;
  }

  _load() {
    try {
      if (fs.existsSync(this.filePath)) {
        const raw = fs.readFileSync(this.filePath, 'utf-8');
        const parsed = JSON.parse(raw || '[]');
        return Array.isArray(parsed) ? parsed : [];
      }
    } catch (err) {
      logger.error(`Failed to load store at ${this.filePath}: ${err.message}`);
    }
    return [];
  }

  _scheduleFlush() {
    if (this.flushTimer) clearTimeout(this.flushTimer);
    this.flushTimer = setTimeout(() => {
      this.flushTimer = null;
      this._flush();
    }, 800);
    this.flushTimer.unref?.();
  }

  _flush() {
    if (this.flushTimer) clearTimeout(this.flushTimer);
    this.flushTimer = null;
    try {
      fs.mkdirSync(path.dirname(this.filePath), { recursive: true });
      const tmpPath = `${this.filePath}.tmp`;
      fs.writeFileSync(tmpPath, JSON.stringify(this.items, null, 2));
      fs.renameSync(tmpPath, this.filePath);
    } catch (err) {
      logger.error(`Failed to persist store at ${this.filePath}: ${err.message}`);
    }
  }

  add(item) {
    this.items.push(item);
    if (!database.isEnabled()) this._scheduleFlush();
    return item;
  }

  all() {
    return this.items;
  }

  clear() {
    this.items = [];
    if (!database.isEnabled()) this._flush();
  }

  find(predicate) {
    return this.items.find(predicate);
  }

  scheduleFlush() {
    this._scheduleFlush();
  }
}

const commentsStore = new JsonStore(config.paths.commentsFile);
const leadsStore = new JsonStore(config.paths.leadsFile);
const creatorBriefsStore = new JsonStore(config.paths.creatorBriefsFile);

async function initialize() {
  if (process.env.NODE_ENV === 'production' && !process.env.DATABASE_URL) {
    throw new Error('Production deployments require DATABASE_URL. Configure a managed PostgreSQL database before starting the API.');
  }
  const snapshot = await database.initialize();
  if (!snapshot) return { mode: 'json' };

  await database.importSnapshot(commentsStore.all(), leadsStore.all(), creatorBriefsStore.all());
  const loaded = await database.loadSnapshot();
  commentsStore.items = loaded.comments;
  leadsStore.items = loaded.leads;
  creatorBriefsStore.items = loaded.creatorBriefs;
  logger.info('PostgreSQL persistence initialized', {
    comments: commentsStore.items.length,
    leads: leadsStore.items.length,
    creatorBriefs: creatorBriefsStore.items.length,
  });
  return { mode: 'postgres' };
}

function recordConsent(record) {
  if (!database.isEnabled()) return Promise.reject(new Error('Durable consent auditing requires DATABASE_URL.'));
  return database.recordConsent({ id: randomUUID(), ...record });
}

async function saveCreatorBrief(userId, input, result) {
  const record = {
    id: randomUUID(),
    userId,
    createdAt: result.generatedAt || new Date().toISOString(),
    topic: input.topic,
    objective: input.objective,
    duration: input.duration,
    footageSource: input.footageSource,
    brief: result.brief,
    model: result.model,
  };
  if (database.isEnabled()) await database.persistCreatorBrief(record);
  creatorBriefsStore.add(record);
  return record;
}

function getCreatorBriefs(userId) {
  return creatorBriefsStore.all()
    .filter((item) => item.userId === userId)
    .sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt))
    .slice(0, 50);
}

async function deleteCreatorBrief(id, userId) {
  const index = creatorBriefsStore.all().findIndex((item) => item.id === id && item.userId === userId);
  if (index === -1) return false;
  if (database.isEnabled()) await database.removeCreatorBrief(id, userId);
  creatorBriefsStore.items.splice(index, 1);
  if (!database.isEnabled()) creatorBriefsStore._flush();
  return true;
}

function isDuplicateComment({ userId, text, timestamp }) {
  return commentsStore.all().some((comment) =>
    comment.userId === userId &&
    comment.text === text &&
    Math.abs(new Date(comment.timestamp) - new Date(timestamp)) < 2000
  );
}

function addComment(comment) {
  if (isDuplicateComment(comment)) return null;
  const saved = commentsStore.add(comment);
  if (database.isEnabled()) database.persistComment(saved);
  return saved;
}

function getComments() {
  return commentsStore.all();
}

function clearComments() {
  commentsStore.clear();
  database.clear('comments');
}

function findLeadByPhone(phoneNumber) {
  return leadsStore.find((lead) => lead.phoneNumber === phoneNumber);
}

function addOrUpdateLead(lead) {
  const existing = findLeadByPhone(lead.phoneNumber);
  if (existing) {
    existing.lastSeen = lead.timestamp;
    existing.mentionCount = (existing.mentionCount || 1) + 1;
    if (database.isEnabled()) database.persistLead(existing);
    else leadsStore.scheduleFlush();
    return { lead: existing, created: false };
  }
  const created = leadsStore.add({
    ...lead,
    firstSeen: lead.timestamp,
    lastSeen: lead.timestamp,
    mentionCount: 1,
    status: 'new',
    notes: '',
    tags: [],
  });
  if (database.isEnabled()) database.persistLead(created);
  return { lead: created, created: true };
}

function updateLead(phoneNumber, updates) {
  const lead = findLeadByPhone(phoneNumber);
  if (!lead) return null;
  Object.assign(lead, updates, { updatedAt: new Date().toISOString() });
  if (!Array.isArray(lead.tags)) lead.tags = [];
  if (database.isEnabled()) database.persistLead(lead);
  else leadsStore.scheduleFlush();
  return lead;
}

function deleteLead(phoneNumber) {
  const index = leadsStore.all().findIndex((lead) => lead.phoneNumber === phoneNumber);
  if (index === -1) return false;
  leadsStore.items.splice(index, 1);
  if (database.isEnabled()) database.removeLead(phoneNumber);
  else leadsStore._flush();
  return true;
}

function getLeads() {
  return leadsStore.all();
}

function clearLeads() {
  leadsStore.clear();
  database.clear('leads');
}

function clearAll() {
  clearComments();
  clearLeads();
}

async function flush() {
  if (!database.isEnabled()) {
    commentsStore._flush();
    leadsStore._flush();
    creatorBriefsStore._flush();
  }
  await database.flush();
}

async function close() {
  await flush();
  await database.close();
}

module.exports = {
  initialize,
  recordConsent,
  saveCreatorBrief,
  getCreatorBriefs,
  deleteCreatorBrief,
  addComment,
  getComments,
  clearComments,
  addOrUpdateLead,
  updateLead,
  deleteLead,
  getLeads,
  clearLeads,
  clearAll,
  flush,
  close,
  health: database.health,
};
