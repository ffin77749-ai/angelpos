import fs from 'fs';
import path from 'path';

let Database: any = null;
try {
  // prefer better-sqlite3 for synchronous transactions
  // eslint-disable-next-line @typescript-eslint/no-var-requires
  Database = require('better-sqlite3');
} catch (e) {
  Database = null;
}

const TENANTS_DIR_NAME = 'data/tenants';
const OPEN_DBS: Map<string, any> = new Map();
let baseDir = process.cwd();

function ensureDir(p: string) {
  if (!fs.existsSync(p)) fs.mkdirSync(p, { recursive: true });
}

function tenantDbPath(tenantId: string) {
  return path.join(baseDir, TENANTS_DIR_NAME, `${tenantId}.db`);
}

function openTenantDb(tenantId: string) {
  if (OPEN_DBS.has(tenantId)) return OPEN_DBS.get(tenantId);
  if (!Database) throw new Error('better-sqlite3 not available');
  ensureDir(path.join(baseDir, TENANTS_DIR_NAME));
  const file = tenantDbPath(tenantId);
  const db = new Database(file);
  // WAL mode and reasonable synchronous
  try { db.pragma('journal_mode = WAL'); } catch (e) {}
  try { db.pragma('synchronous = NORMAL'); } catch (e) {}
  try { db.pragma('foreign_keys = ON'); } catch (e) {}

  // Create schema if missing
  db.exec(`
    CREATE TABLE IF NOT EXISTS orders (
      id TEXT PRIMARY KEY,
      data TEXT,
      timestamp INTEGER
    );
    CREATE INDEX IF NOT EXISTS idx_orders_timestamp ON orders(timestamp);

    CREATE TABLE IF NOT EXISTS products (
      id TEXT PRIMARY KEY,
      data TEXT,
      timestamp INTEGER
    );
    CREATE INDEX IF NOT EXISTS idx_products_timestamp ON products(timestamp);

    CREATE TABLE IF NOT EXISTS users (
      id TEXT PRIMARY KEY,
      data TEXT,
      timestamp INTEGER
    );
    CREATE INDEX IF NOT EXISTS idx_users_timestamp ON users(timestamp);

    CREATE TABLE IF NOT EXISTS members (
      id TEXT PRIMARY KEY,
      data TEXT,
      timestamp INTEGER
    );

    CREATE TABLE IF NOT EXISTS settings (
      key TEXT PRIMARY KEY,
      value TEXT
    );
  `);

  OPEN_DBS.set(tenantId, db);
  return db;
}

export function init(rootDir?: string) {
  baseDir = rootDir || process.cwd();
  ensureDir(path.join(baseDir, TENANTS_DIR_NAME));
  if (!Database) throw new Error('better-sqlite3 not available');
}

export function migrateTenantFromJSON(tenantId: string, data: any) {
  try {
    const db = openTenantDb(tenantId);
    const tx = db.transaction((tData: any) => {
      // Orders
      const insOrder = db.prepare('INSERT INTO orders(id, data, timestamp) VALUES (?, ?, ?) ON CONFLICT(id) DO UPDATE SET data=excluded.data, timestamp=excluded.timestamp');
      (tData.orders || []).forEach((o: any) => {
        try { insOrder.run(o.id || String(o.receiptNo || uuidPlaceholder()), JSON.stringify(o), o.serverTimestamp || Date.now()); } catch (e) { /* ignore malformed entries */ }
      });

      // Products
      const insProd = db.prepare('INSERT INTO products(id, data, timestamp) VALUES (?, ?, ?) ON CONFLICT(id) DO UPDATE SET data=excluded.data, timestamp=excluded.timestamp');
      (tData.products || []).forEach((p: any) => {
        try { insProd.run(p.id || String(p.sku || Date.now()), JSON.stringify(p), p.timestamp || Date.now()); } catch (e) {}
      });

      // Users
      const insUser = db.prepare('INSERT INTO users(id, data, timestamp) VALUES (?, ?, ?) ON CONFLICT(id) DO UPDATE SET data=excluded.data, timestamp=excluded.timestamp');
      (tData.users || []).forEach((u: any) => {
        try { insUser.run(u.id || String(u.userId || Date.now()), JSON.stringify(u), Date.now()); } catch (e) {}
      });

      // Members
      const insMember = db.prepare('INSERT INTO members(id, data, timestamp) VALUES (?, ?, ?) ON CONFLICT(id) DO UPDATE SET data=excluded.data, timestamp=excluded.timestamp');
      (tData.members || []).forEach((m: any) => {
        try { insMember.run(m.id || String(m.memberId || Date.now()), JSON.stringify(m), Date.now()); } catch (e) {}
      });

      // Settings
      const insSet = db.prepare('INSERT INTO settings(key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value=excluded.value');
      try { insSet.run('settings', JSON.stringify(tData.settings || {})); } catch (e) {}
    });
    tx(data);
  } catch (e) {
    console.error('[SQLITE MIGRATE] tenant', tenantId, 'migration error', e && String(e));
  }
}

function uuidPlaceholder() { return `tmp-${Date.now()}-${Math.floor(Math.random()*1000)}`; }

export function getTenantSnapshot(tenantId: string) {
  try {
    const db = openTenantDb(tenantId);
    const orders = db.prepare('SELECT data FROM orders ORDER BY timestamp DESC').all().map((r: any) => safeJsonParse(r.data));
    const products = db.prepare('SELECT data FROM products ORDER BY timestamp DESC').all().map((r: any) => safeJsonParse(r.data));
    const users = db.prepare('SELECT data FROM users ORDER BY timestamp DESC').all().map((r: any) => safeJsonParse(r.data));
    const members = db.prepare('SELECT data FROM members ORDER BY timestamp DESC').all().map((r: any) => safeJsonParse(r.data));
    const settingsRow = db.prepare('SELECT value FROM settings WHERE key = ?').get('settings');
    const settings = settingsRow ? safeJsonParse(settingsRow.value) : {};
    return { orders, products, users, members, settings };
  } catch (e) {
    console.error('[SQLITE] getTenantSnapshot error', tenantId, e && String(e));
    return { orders: [], products: [], users: [], members: [], settings: {} };
  }
}

function safeJsonParse(s: string) { try { return JSON.parse(s); } catch (e) { return { _raw: s }; } }

export function saveOrder(tenantId: string, order: any, timestamp?: number) {
  const db = openTenantDb(tenantId);
  const ts = timestamp || (order && order.serverTimestamp) || Date.now();
  const tx = db.transaction((o: any, t: number) => {
    const up = db.prepare('INSERT INTO orders(id, data, timestamp) VALUES (?, ?, ?) ON CONFLICT(id) DO UPDATE SET data=excluded.data, timestamp=excluded.timestamp');
    up.run(o.id || uuidPlaceholder(), JSON.stringify(o), t);
  });
  tx(order, ts);
}

// Per-table upsert APIs (transactional, granular)
export function upsertOrder(tenantId: string, order: any, timestamp?: number) {
  return saveOrder(tenantId, order, timestamp);
}

export function getOrderById(tenantId: string, orderId: string) {
  try {
    const db = openTenantDb(tenantId);
    const row = db.prepare('SELECT data FROM orders WHERE id = ?').get(orderId);
    if (!row) return null;
    return safeJsonParse(row.data);
  } catch (e) {
    console.error('[SQLITE] getOrderById error', tenantId, orderId, e && String(e));
    return null;
  }
}

export function finalizeOrder(tenantId: string, orderId: string, fields: any) {
  try {
    const db = openTenantDb(tenantId);
    const tx = db.transaction((id: string, f: any) => {
      const existing = db.prepare('SELECT data FROM orders WHERE id = ?').get(id);
      let base = existing ? safeJsonParse(existing.data) : null;
      if (!base) base = { id };
      // merge fields into base
      const merged = { ...base, ...f };
      // ensure completed status and timestamps are respected
      if (f.status === 'completed') merged.status = 'completed';
      if (!merged.serverTimestamp) merged.serverTimestamp = Date.now();
      const up = db.prepare('INSERT INTO orders(id, data, timestamp) VALUES (?, ?, ?) ON CONFLICT(id) DO UPDATE SET data=excluded.data, timestamp=excluded.timestamp');
      up.run(id, JSON.stringify(merged), merged.serverTimestamp || Date.now());
    });
    tx(orderId, fields || {});
    return true;
  } catch (e) {
    console.error('[SQLITE] finalizeOrder error', tenantId, orderId, e && String(e));
    return false;
  }
}

export function getOrdersSince(tenantId: string, since: number) {
  try {
    const db = openTenantDb(tenantId);
    const rows = db.prepare('SELECT data FROM orders WHERE timestamp > ? ORDER BY timestamp ASC').all(since || 0);
    return rows.map((r: any) => safeJsonParse(r.data));
  } catch (e) {
    console.error('[SQLITE] getOrdersSince error', tenantId, e && String(e));
    return [];
  }
}

export function upsertUser(tenantId: string, user: any) {
  try {
    const db = openTenantDb(tenantId);
    const tx = db.transaction((u: any) => {
      const stmt = db.prepare('INSERT INTO users(id, data, timestamp) VALUES (?, ?, ?) ON CONFLICT(id) DO UPDATE SET data=excluded.data, timestamp=excluded.timestamp');
      stmt.run(u.id || String(u.userId || uuidPlaceholder()), JSON.stringify(u), Date.now());
    });
    tx(user);
    return true;
  } catch (e) {
    console.error('[SQLITE] upsertUser error', tenantId, e && String(e));
    return false;
  }
}

export function upsertProduct(tenantId: string, product: any) {
  try {
    const db = openTenantDb(tenantId);
    const tx = db.transaction((p: any) => {
      const stmt = db.prepare('INSERT INTO products(id, data, timestamp) VALUES (?, ?, ?) ON CONFLICT(id) DO UPDATE SET data=excluded.data, timestamp=excluded.timestamp');
      stmt.run(p.id || String(p.sku || uuidPlaceholder()), JSON.stringify(p), Date.now());
    });
    tx(product);
    return true;
  } catch (e) {
    console.error('[SQLITE] upsertProduct error', tenantId, e && String(e));
    return false;
  }
}

export function upsertMember(tenantId: string, member: any) {
  try {
    const db = openTenantDb(tenantId);
    const tx = db.transaction((m: any) => {
      const stmt = db.prepare('INSERT INTO members(id, data, timestamp) VALUES (?, ?, ?) ON CONFLICT(id) DO UPDATE SET data=excluded.data, timestamp=excluded.timestamp');
      stmt.run(m.id || String(m.memberId || uuidPlaceholder()), JSON.stringify(m), Date.now());
    });
    tx(member);
    return true;
  } catch (e) {
    console.error('[SQLITE] upsertMember error', tenantId, e && String(e));
    return false;
  }
}

export function getAllTenants(): Record<string, any> {
  const dir = path.join(baseDir, TENANTS_DIR_NAME);
  const out: Record<string, any> = {};
  try {
    ensureDir(dir);
    const files = fs.readdirSync(dir).filter(f => f.endsWith('.db'));
    for (const f of files) {
      const tid = f.replace(/\.db$/, '');
      out[tid] = getTenantSnapshot(tid);
    }
  } catch (e) {
    console.error('[SQLITE] getAllTenants failed', e && String(e));
  }
  return out;
}

export function closeAll() {
  OPEN_DBS.forEach((db, k) => {
    try { db.close(); } catch (e) {}
  });
  OPEN_DBS.clear();
}
