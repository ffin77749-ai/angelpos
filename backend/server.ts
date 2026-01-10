/**
 * Angel POS Multi-Tenant Sync Backend
 * 
 * This is a simple multi-tenant backend that:
 * - Receives sync data from Electron clients
 * - Stores in PostgreSQL (isolated by tenant)
 * - Returns sync updates back to clients
 * - Works offline-first (local SQLite syncs when online)
 */

import express from 'express';
import cors from 'cors';
import dotenv from 'dotenv';
import { Pool } from 'pg';
import { v4 as uuidv4 } from 'uuid';
import fs from 'fs';
import path from 'path';
// Global lifecycle diagnostics (temporary)
process.on('exit', (code) => {
  try {
    console.log('[LIFECYCLE] process.exit', code);
  } catch (e) {}
});
process.on('uncaughtException', (err) => {
  try {
    console.error('[LIFECYCLE] uncaughtException', err && (((err as any).stack) || err));
  } catch (e) {}
});
process.on('unhandledRejection', (reason, promise) => {
  try {
    console.error('[LIFECYCLE] unhandledRejection', reason && (((reason as any).stack) || reason), 'promise=', promise);
  } catch (e) {}
});

console.log('[BOOT] server.ts top-level executing');
dotenv.config();

const app = express();
console.log('[BOOT] express app created');
console.log('[BOOT] app instance: ' + (app && app.constructor ? app.constructor.name : 'unknown'));
const PORT = Number(process.env.PORT) || 3001;

// Middleware
console.log('[BOOT] wiring middleware');
app.use(cors());
app.use(express.json({ limit: '50mb' }));

// In-memory database for demo (replace with PostgreSQL in production)
// Structure: { [tenantId]: { orders: [...], products: [...], users: [...], lastSync: timestamp } }
const demoDatabase: Record<string, any> = {};

const DEMO_DB_FILE = path.join(process.cwd(), 'backend_demo_db.json');

// Server operational mode default — allow override via env at startup.
let SERVER_MODE: 'host' | 'standalone' = (process.env.SERVER_MODE && String(process.env.SERVER_MODE).toLowerCase() === 'standalone') ? 'standalone' : 'host';

// Diagnostics: track whether the sqlite adapter was initialized and per-tenant migration results
let adapterInitialized = false;
let adapterInitError: string | null = null;
const tenantMigrationStatus: Record<string, string> = {};

function loadDemoDB() {
  try {
    // Prefer SQLite adapter for host-only durable demo storage when available
    try {
      // dynamic import to avoid failing when native module missing
      // eslint-disable-next-line @typescript-eslint/no-var-requires
      const sqlite = require('./sqlite_adapter');
      try {
        // initialize adapter (uses process.cwd() by default) only when this process is authoritative Host
        try {
          if (typeof SERVER_MODE !== 'undefined' && SERVER_MODE === 'host') {
            sqlite.init();
            adapterInitialized = true;
          }
        } catch (e) {
          // if SERVER_MODE is not yet defined at runtime or init failed, avoid throwing here and fall back
          try {
            if (process.env.SERVER_MODE === 'host') {
              sqlite.init();
              adapterInitialized = true;
            }
          } catch (ee) {
            adapterInitError = String(ee || 'unknown');
          }
        }

        // If legacy JSON demo DB exists, migrate it into per-tenant sqlite DBs
        if (fs.existsSync(DEMO_DB_FILE)) {
          try {
            const raw = fs.readFileSync(DEMO_DB_FILE, 'utf-8');
            const parsed = JSON.parse(raw || '{}');
            Object.keys(parsed || {}).forEach(tid => {
              try {
                sqlite.migrateTenantFromJSON(tid, parsed[tid]);
                tenantMigrationStatus[tid] = 'migrated';
              } catch (e) {
                tenantMigrationStatus[tid] = 'error: ' + String(e);
                console.warn('[DEMO DB] tenant migration failed for', tid, String(e));
              }
            });
            // rename the legacy file to indicate migrated state
            try { fs.renameSync(DEMO_DB_FILE, DEMO_DB_FILE + '.migrated'); } catch (e) {}
            console.log('[DEMO DB] Migrated legacy backend_demo_db.json into sqlite per-tenant DBs');
          } catch (e) {
            console.warn('[DEMO DB] failed to parse legacy JSON for migration', e && String(e));
          }
        }

        try {
          const tenants = sqlite.getAllTenants();
          Object.assign(demoDatabase, tenants || {});
          console.log('[DEMO DB] Loaded demo database from sqlite adapter');
        } catch (e) {
          console.warn('[DEMO DB] failed to read tenants from sqlite adapter', e && String(e));
        }
        return;
      } catch (e) {
        console.warn('[DEMO DB] sqlite adapter init failed or migration failed, falling back to JSON file', e && String(e));
      }
    } catch (e) {
      // adapter not available; fall through to JSON file
    }

    if (fs.existsSync(DEMO_DB_FILE)) {
      const raw = fs.readFileSync(DEMO_DB_FILE, 'utf-8');
      const parsed = JSON.parse(raw);
      Object.assign(demoDatabase, parsed || {});
      console.log('[DEMO DB] Loaded demo database from disk');
    }
  } catch (e) {
    console.error('Failed to load demo DB:', e);
  }
}

function saveDemoDB() {
  try {
    // Try sqlite adapter first
    try {
      // Only attempt sqlite persistence when this process is authoritative host
      if (typeof SERVER_MODE !== 'undefined' && SERVER_MODE === 'host') {
        // eslint-disable-next-line @typescript-eslint/no-var-requires
        const sqlite = require('./sqlite_adapter');
        try {
          try { if (typeof sqlite.init === 'function') sqlite.init(); adapterInitialized = true; } catch (e) { adapterInitError = String(e || 'unknown'); }
          // persist each tenant atomically by using the migration/upsert helper
          Object.keys(demoDatabase || {}).forEach(tid => {
            const entry = demoDatabase[tid] || {};
            try {
              sqlite.migrateTenantFromJSON(tid, entry);
              tenantMigrationStatus[tid] = 'migrated';
            } catch (e) {
              tenantMigrationStatus[tid] = 'error: ' + String(e);
              console.warn('[DEMO DB] sqlite tenant save failed for', tid, String(e));
            }
          });
          return;
        } catch (e) {
          console.warn('[DEMO DB] sqlite adapter save failed, falling back to JSON', e && String(e));
        }
      }
    } catch (e) {}

    fs.writeFileSync(DEMO_DB_FILE, JSON.stringify(demoDatabase, null, 2), 'utf-8');
  } catch (e) {
    console.error('Failed to save demo DB:', e);
  }
}

const USE_DEMO_MODE = !process.env.DATABASE_URL;

console.log('[BOOT] checking USE_DEMO_MODE ->', USE_DEMO_MODE);
if (USE_DEMO_MODE) {
  console.log('[BOOT] entering demo-mode: loading demo DB');
  loadDemoDB();
  // Startup visibility: print SERVER_MODE and sqlite adapter/migration diagnostics
  try {
    console.log('[BOOT] SERVER_MODE =', SERVER_MODE);
    console.log('[BOOT] sqlite adapter initialized =', !!adapterInitialized, adapterInitError ? ('error=' + adapterInitError) : '');
    const migratedTenants = Object.keys(tenantMigrationStatus || {});
    if (migratedTenants.length) {
      console.log('[BOOT] tenant migration summary:');
      migratedTenants.forEach(tid => console.log('  -', tid, ':', tenantMigrationStatus[tid]));
    }
  } catch (e) {}
}

// Server identity
const SERVER_ID = uuidv4();

// package version for status replies
let PACKAGE_VERSION = '0.0.0';
try {
  const pkgPath = path.join(process.cwd(), 'package.json');
  if (fs.existsSync(pkgPath)) {
    const pkg = JSON.parse(fs.readFileSync(pkgPath, 'utf8'));
    PACKAGE_VERSION = pkg && pkg.version ? String(pkg.version) : PACKAGE_VERSION;
  }
} catch (e) {}

// Server operational mode: 'host' accepts writes; 'standalone' rejects client writes
// SERVER_MODE is declared earlier to allow load-time checks; preserve current runtime value here.
// (this line intentionally left as a no-op to avoid redeclaring the variable)

// Helper: record client activity per tenant (using IP as fallback)
async function recordClientActivity(req: any) {
  try {
    const tenantId = req.body?.tenantId || req.query?.tenantId || '_global';
    // Ensure tenant is normalized before mutating/persisting metadata
    try {
      await initTenant(tenantId);
    } catch (e) {
      // swallow init errors for tracking
    }
    const ip = (req.ip || req.headers['x-forwarded-for'] || req.connection?.remoteAddress || 'unknown').toString();
    // Prefer client ID header if present
    const clientIdHeader = (req.headers && (req.headers['x-client-id'] || req.headers['x-client-id'.toLowerCase()])) || null;
    const clientId = clientIdHeader ? clientIdHeader.toString() : null;
    if (!demoDatabase[tenantId]) demoDatabase[tenantId] = { ...(demoDatabase[tenantId] || {}), _meta: { clients: {} } };
    const meta = demoDatabase[tenantId]._meta || { clients: {} };
    meta.clients = meta.clients || {};
    const key = clientId || ip;
    // Do NOT record user role in LAN metadata (LAN layer must not know POS roles)
    meta.clients[key] = { clientId: clientId || null, lastSeen: Date.now(), ip };
    demoDatabase[tenantId]._meta = meta;
    // persist metadata
    try { saveDemoDB(); } catch (e) {}
  } catch (e) {
    // ignore tracking errors
  }
}

/**
 * HOST AUTHORITY NOTES:
 * The host is the single source of truth for orders/sales and point mutations.
 * Clients should POST order creation requests to the host; the host validates,
 * persists, and returns canonical order data. Finalization (payment) is
 * performed by the host and is guarded to be idempotent (can't finalize twice).
 */
/**
 * DEMO MODE: Use in-memory storage
 * For production, uncomment PostgreSQL code below and set DATABASE_URL env var
 */

let pool: Pool | null = null;

if (!USE_DEMO_MODE) {
  console.log('[BOOT] initializing production DB pool');
  pool = new Pool({
    connectionString: process.env.DATABASE_URL,
  });

  pool.on('error', (err) => {
    console.error('Pool error:', err);
  });
}

/**
 * Initialize tenant database/schema
 * In demo mode: creates object in memory
 * In production: creates schema in PostgreSQL
 */
async function initTenant(tenantId: string) {
  if (USE_DEMO_MODE) {
    // If sqlite adapter is available, try to load tenant snapshot from per-tenant DB
    try {
      // eslint-disable-next-line @typescript-eslint/no-var-requires
      const sqlite = require('./sqlite_adapter');
      try {
        if (SERVER_MODE === 'host') sqlite.init();
        if (!demoDatabase[tenantId]) {
          const snap = sqlite.getTenantSnapshot(tenantId);
          if (snap && (snap.orders?.length || snap.products?.length || snap.users?.length || Object.keys(snap.settings || {}).length)) {
            demoDatabase[tenantId] = snap;
          }
        }
      } catch (e) {
        // adapter init/read failed; fallback to in-memory behavior below
      }
    } catch (e) {}

    // If tenant entry doesn't exist (no sqlite data), create a fresh normalized tenant object
    if (!demoDatabase[tenantId]) {
      demoDatabase[tenantId] = {
        orders: [],
        products: [],
        users: [],
        members: [],
        settings: {},
        lastSync: Date.now(),
        _meta: (demoDatabase[tenantId] && demoDatabase[tenantId]._meta) || { clients: {} }
      };
      try { saveDemoDB(); } catch (e) {}
    } else {
      // Normalize existing tenant object to ensure expected arrays/structures exist
      const t = demoDatabase[tenantId];
      if (!t.orders) t.orders = [];
      if (!t.products) t.products = [];
      if (!t.users) t.users = [];
      // Safety-net: if tenant users array is empty at startup, create a default admin
      try {
        if (Array.isArray(t.users) && t.users.length === 0) {
          const defaultAdmin = { id: `admin-${Date.now()}`, name: 'Default Admin', role: 'admin', pin: '1234' };
          t.users = [defaultAdmin];
          console.warn(`[TENANT-INIT] tenant ${tenantId} had no users; created default admin ${defaultAdmin.id}`);
        }
      } catch (e) {
        // ignore
      }
      if (!t.members) t.members = [];
      if (!t.settings) t.settings = {};
      if (!t._meta) t._meta = { clients: {} };
      if (!t.lastSync) t.lastSync = Date.now();
      try { saveDemoDB(); } catch (e) {}
    }
    return;
  }

  // PostgreSQL initialization (production)
  if (!pool) return;
  try {
    const schemaName = `tenant_${tenantId.replace(/-/g, '_')}`;
    await pool.query(`CREATE SCHEMA IF NOT EXISTS "${schemaName}"`);

    // Create tables
    await pool.query(`
      CREATE TABLE IF NOT EXISTS "${schemaName}".orders (
        id UUID PRIMARY KEY,
        data JSONB,
        timestamp BIGINT,
        created_at TIMESTAMP DEFAULT NOW()
      );
      
      CREATE TABLE IF NOT EXISTS "${schemaName}".products (
        id UUID PRIMARY KEY,
        data JSONB,
        timestamp BIGINT,
        created_at TIMESTAMP DEFAULT NOW()
      );
      
      CREATE TABLE IF NOT EXISTS "${schemaName}".sync_log (
        id UUID PRIMARY KEY,
        operation TEXT,
        table_name TEXT,
        timestamp BIGINT,
        created_at TIMESTAMP DEFAULT NOW()
      );
    `);
  } catch (error) {
    console.error('Error initializing tenant:', error);
  }
}

// Helper: resolve user by authoritative storage (sqlite if available, fallback to memory)
async function findUserInTenant(tenantId: string, userId: string) {
  try {
    // eslint-disable-next-line @typescript-eslint/no-var-requires
    const sqlite = require('./sqlite_adapter');
    try {
      if (SERVER_MODE === 'host') sqlite.init();
      const snap = sqlite.getTenantSnapshot(tenantId);
      if (snap && Array.isArray(snap.users)) {
        return (snap.users || []).find((u: any) => u && (u.id === userId || u.userId === userId || String(u.id) === String(userId))) || null;
      }
    } catch (e) {
      // fall through to in-memory fallback
    }
  } catch (e) {}

  try {
    const t = demoDatabase[tenantId];
    if (t && Array.isArray(t.users)) {
      return (t.users || []).find((u: any) => u && (u.id === userId || u.userId === userId || String(u.id) === String(userId))) || null;
    }
  } catch (e) {}
  return null;
}

console.log('[BOOT] defining route: POST /api/sync/upload');
app.post('/api/sync/upload', async (req, res) => {
  try {
    const tenantId = req.body?.tenantId || req.query?.tenantId || '_global';
    const password = req.body?.password || null;
    const timestamp = req.body?.timestamp || Date.now();
    const data = req.body?.data || {};

    // Simple auth (replace with proper JWT in production)
    if (password !== process.env.SYNC_PASSWORD && process.env.SYNC_PASSWORD !== undefined) {
      return res.status(401).json({ error: 'Invalid password' });
    }

    if (!tenantId || !data) {
      return res.status(400).json({ error: 'Missing tenantId or data' });
    }

    // Initialize tenant if not exists
    await initTenant(tenantId);
    try {
      console.log('[DEBUG] tenant after init:', JSON.stringify(demoDatabase[tenantId] || {}));
    } catch (e) {}

    if (USE_DEMO_MODE) {
      // Demo mode: prefer sqlite adapter for durable per-row writes
      try {
        if (SERVER_MODE === 'host') {
          // eslint-disable-next-line @typescript-eslint/no-var-requires
          const sqlite = require('./sqlite_adapter');
          try {
            sqlite.init();
            // Orders
            if (data.orders && Array.isArray(data.orders)) {
              for (const order of data.orders) {
                if (!order.id) order.id = order.id || (order.receiptNo ? String(order.receiptNo) : uuidv4());
                sqlite.upsertOrder(tenantId, order, timestamp || order.serverTimestamp || Date.now());
              }
            }
            // Products
            if (data.products && Array.isArray(data.products)) {
              for (const p of data.products) {
                sqlite.upsertProduct(tenantId, p);
              }
            }
            // Users
            if (data.users && Array.isArray(data.users)) {
              for (const u of data.users) {
                sqlite.upsertUser(tenantId, u);
              }
            }
            // Members
            if (data.members && Array.isArray(data.members)) {
              for (const m of data.members) {
                sqlite.upsertMember(tenantId, m);
              }
            }
            return res.json({ success: true, message: 'Data synced to sqlite', tenantId, timestamp: timestamp || Date.now() });
          } catch (e) {
            console.warn('[SYNC] sqlite adapter write failed, falling back to memory', e && String(e));
          }
        }
      } catch (e) {
        // adapter not present or SERVER_MODE !== 'host'
      }

      // Fallback: Demo mode store in memory
      demoDatabase[tenantId] = {
        ...demoDatabase[tenantId],
        ...data,
        lastSync: timestamp || Date.now(),
      };

      console.log(`[SYNC] Uploaded data for tenant: ${tenantId} at ${new Date().toISOString()}`);

      return res.json({
        success: true,
        message: 'Data synced successfully',
        tenantId,
        timestamp: demoDatabase[tenantId].lastSync,
      });
    }

    // PostgreSQL mode: store in database
    if (!pool) {
      return res.status(500).json({ error: 'Database not configured' });
    }

    const schemaName = `tenant_${tenantId.replace(/-/g, '_')}`;

    // Store orders
    if (data.orders && Array.isArray(data.orders)) {
      for (const order of data.orders) {
        await pool.query(
          `INSERT INTO "${schemaName}".orders (id, data, timestamp) 
           VALUES ($1, $2, $3)
           ON CONFLICT (id) DO UPDATE SET data = $2, timestamp = $3`,
          [order.id || uuidv4(), JSON.stringify(order), timestamp || Date.now()]
        );
      }
    }

    // Store products
    if (data.products && Array.isArray(data.products)) {
      for (const product of data.products) {
        await pool.query(
          `INSERT INTO "${schemaName}".products (id, data, timestamp) 
           VALUES ($1, $2, $3)
           ON CONFLICT (id) DO UPDATE SET data = $2, timestamp = $3`,
          [product.id || uuidv4(), JSON.stringify(product), timestamp || Date.now()]
        );
      }
    }

    console.log(`[SYNC] Uploaded data for tenant: ${tenantId}`);

    res.json({
      success: true,
      message: 'Data synced successfully',
      tenantId,
      timestamp: timestamp || Date.now(),
    });
  } catch (error) {
    console.error('Upload error:', error);
    res.status(500).json({ error: 'Sync failed', details: String(error) });
  }
});

/**
 * POST /api/orders/create
 * Clients create orders by calling this endpoint. Host persists order as pending
 * and returns the stored order. Idempotency: if order.id exists, upsert is used.
 */
console.log('[BOOT] defining route: POST /api/orders/create');
app.post('/api/orders/create', async (req, res) => {
  // (route defined)
  try {
    if (SERVER_MODE === 'standalone') {
      return res.status(423).json({ error: 'Server is in Standalone mode', code: 'SERVER_STANDALONE', message: 'Host has been set to Standalone and is rejecting client write requests.' });
    }
    await recordClientActivity(req);
    console.log('[TRACE_CREATE] after recordClientActivity');
    const { tenantId, order } = req.body;
    console.log('[TRACE_CREATE] tenantId=', tenantId, 'orderPresent=', !!order);
    if (!tenantId || !order) return res.status(400).json({ error: 'Missing tenantId or order' });
    await initTenant(tenantId);

    // Server-side role verification: authoritative lookup by userId only.
    try {
      let roleStr: string | null = null;
      const userId = req.body && req.body.userId;
      if (userId) {
        try {
          const u = await findUserInTenant(tenantId, String(userId));
          if (u && u.role) roleStr = String(u.role);
        } catch (e) {
          // ignore tenant lookup errors
        }
      }

      // Do NOT trust client-supplied headers/body for role. If no authoritative
      // role is found, reject operations that require role verification.
      if (order && order.status === 'completed') {
        if (!roleStr) return res.status(401).json({ error: 'Unauthorized: missing user role', code: 'ROLE_MISSING' });
        if (roleStr === 'teller') return res.status(403).json({ error: 'Role forbidden: teller cannot create completed orders', code: 'ROLE_FORBIDDEN' });
      }
    } catch (e) {
      // ignore errors in role enforcement flow
    }
    console.log('[TRACE_CREATE] after initTenant demoDatabase tenant keys=', Object.keys(demoDatabase[tenantId] || {}));
    if (USE_DEMO_MODE) {
      // Prefer sqlite adapter for per-row writes when available
      try {
        if (SERVER_MODE === 'host') {
          // eslint-disable-next-line @typescript-eslint/no-var-requires
          const sqlite = require('./sqlite_adapter');
          try {
            sqlite.init();
          // Idempotency by key: scan recent orders
          const key = order.idempotencyKey || order.idempotency_key || null;
          if (key) {
            const found = sqlite.getOrdersSince(tenantId, 0).find((o: any) => o && (o.idempotencyKey === key || o.idempotency_key === key));
            if (found) return res.json({ success: true, order: found });
          }

          // ensure id
          if (!order.id) order.id = order.id || (order.receiptNo ? String(order.receiptNo) : uuidv4());
          const saved = { ...order, status: order.status || 'pending', serverTimestamp: Date.now(), idempotencyKey: (order.idempotencyKey || order.idempotency_key) || null };
          sqlite.upsertOrder(tenantId, saved, saved.serverTimestamp);
          return res.json({ success: true, order: saved });
          } catch (e) {
            console.warn('[CREATE] sqlite adapter path failed, falling back to memory', e && String(e));
          }
        }
      } catch (e) {}

      // Fallback to in-memory behavior
      const tenant = demoDatabase[tenantId];
      const key = order.idempotencyKey || order.idempotency_key || null;
      if (key) {
        const existing = (tenant.orders || []).find((o: any) => o.idempotencyKey === key || o.idempotency_key === key);
        if (existing) {
          return res.json({ success: true, order: existing });
        }
      }

      const idx = (tenant.orders || []).findIndex((o: any) => o.id === order.id || o.receiptNo === order.receiptNo);
      const saved = { ...order, status: order.status || 'pending', serverTimestamp: Date.now(), idempotencyKey: key || null };
      if (idx === -1) tenant.orders.unshift(saved);
      else tenant.orders[idx] = { ...tenant.orders[idx], ...saved };
      demoDatabase[tenantId] = tenant;
      saveDemoDB();
      return res.json({ success: true, order: saved });
    }
    // Production implementation would persist to DB
    return res.status(501).json({ error: 'Not implemented in production mode' });
  } catch (err) {
    console.error('Create order error:', err);
    res.status(500).json({ error: 'Create order failed' });
  }
});

/**
 * GET /api/orders/pending?tenantId=xxx
 * Returns list of pending orders for the tenant
 */
console.log('[BOOT] defining route: GET /api/orders/pending');
app.get('/api/orders/pending', async (req, res) => {
  try {
    await recordClientActivity(req);
    const tenantId = req.query.tenantId as string;
    if (!tenantId) return res.status(400).json({ error: 'Missing tenantId' });
    await initTenant(tenantId);
    if (USE_DEMO_MODE) {
      // Prefer sqlite read when available
      try {
        if (SERVER_MODE === 'host') {
          // eslint-disable-next-line @typescript-eslint/no-var-requires
          const sqlite = require('./sqlite_adapter');
          try {
            sqlite.init();
            const all = sqlite.getOrdersSince(tenantId, 0) || [];
            const pending = (all || []).filter((o: any) => o.status === 'pending');
            return res.json({ success: true, orders: pending });
          } catch (e) {}
        }
      } catch (e) {}

      const tenant = demoDatabase[tenantId];
      const pending = (tenant.orders || []).filter((o: any) => o.status === 'pending');
      return res.json({ success: true, orders: pending });
    }
    return res.status(501).json({ error: 'Not implemented in production mode' });
  } catch (err) {
    console.error('Pending orders error:', err);
    res.status(500).json({ error: 'Failed to fetch pending orders' });
  }
});

/**
 * GET /api/orders/since?tenantId=xxx&since=timestamp
 * Returns orders changed since timestamp
 */
console.log('[BOOT] defining route: GET /api/orders/since');
app.get('/api/orders/since', async (req, res) => {
  try {
    await recordClientActivity(req);
    const tenantId = req.query.tenantId as string;
    const since = req.query.since ? parseInt(req.query.since as string, 10) : 0;
    if (!tenantId) return res.status(400).json({ error: 'Missing tenantId' });
    await initTenant(tenantId);
    if (USE_DEMO_MODE) {
      try {
        if (SERVER_MODE === 'host') {
          // eslint-disable-next-line @typescript-eslint/no-var-requires
          const sqlite = require('./sqlite_adapter');
          try {
            sqlite.init();
            const orders = sqlite.getOrdersSince(tenantId, since || 0) || [];
            return res.json({ success: true, orders });
          } catch (e) {}
        }
      } catch (e) {}
      const tenant = demoDatabase[tenantId];
      const orders = (tenant.orders || []).filter((o: any) => (o.serverTimestamp || 0) > (since || 0));
      return res.json({ success: true, orders });
    }
    return res.status(501).json({ error: 'Not implemented in production mode' });
  } catch (e) {
    console.error('orders.since error', e);
    return res.status(500).json({ error: String(e) });
  }
});

/**
 * GET /api/orders/:id?tenantId=xxx
 */
console.log('[BOOT] defining route: GET /api/orders/:id');
app.get('/api/orders/:id', async (req, res) => {
  try {
    await recordClientActivity(req);
    const tenantId = (req.query as any)?.tenantId as string;
    const orderId = req.params.id;
    if (!tenantId || !orderId) return res.status(400).json({ error: 'Missing tenantId or orderId' });
    await initTenant(tenantId);
    if (USE_DEMO_MODE) {
      try {
        if (SERVER_MODE === 'host') {
          // eslint-disable-next-line @typescript-eslint/no-var-requires
          const sqlite = require('./sqlite_adapter');
          try {
            sqlite.init();
            const order = sqlite.getOrderById(tenantId, orderId);
            if (!order) return res.status(404).json({ error: 'Order not found' });
            return res.json({ success: true, order });
          } catch (e) {}
        }
      } catch (e) {}
      const tenant = demoDatabase[tenantId];
      const order = (tenant.orders || []).find((o: any) => o.id === orderId || o.receiptNo === orderId);
      if (!order) return res.status(404).json({ error: 'Order not found' });
      return res.json({ success: true, order });
    }
    return res.status(501).json({ error: 'Not implemented in production mode' });
  } catch (e) {
    console.error('orders.get by id error', e);
    return res.status(500).json({ error: String(e) });
  }
});

/**
 * POST /api/orders/finalize
 * Finalize (complete) an order. Host enforces single-finalize and applies
 * point mutations. Body: { tenantId, orderId, paymentInfo }
 */
console.log('[BOOT] defining route: POST /api/orders/finalize');
app.post('/api/orders/finalize', async (req, res) => {
  try {
    console.log('[TRACE] create handler start, req.body keys=', Object.keys(req.body || {}));
    if (SERVER_MODE === 'standalone') {
      return res.status(423).json({ error: 'Server is in Standalone mode', code: 'SERVER_STANDALONE', message: 'Host has been set to Standalone and is rejecting client write requests.' });
    }
    await recordClientActivity(req);
    console.log('[TRACE] after recordClientActivity, demoDatabase keys=', Object.keys(demoDatabase));
    const { tenantId, orderId, paymentInfo } = req.body;
    // Server-side role verification: authoritative lookup by userId only.
    try {
      let roleStr: string | null = null;
      const userId = req.body && req.body.userId;
      if (tenantId && userId) {
        try {
          await initTenant(tenantId);
          const u = await findUserInTenant(tenantId, String(userId));
          if (u && u.role) roleStr = String(u.role);
        } catch (e) {
          // ignore tenant lookup errors
        }
      }

      // Do NOT accept client-supplied headers/body for role. Require authoritative role.
      if (!roleStr) return res.status(401).json({ error: 'Unauthorized: missing user role', code: 'ROLE_MISSING' });
      if (roleStr === 'teller') return res.status(403).json({ error: 'Role forbidden: teller cannot finalize orders', code: 'ROLE_FORBIDDEN' });
    } catch (e) {
      // ignore parsing errors
    }
    console.log('[TRACE] parsed tenantId=', tenantId);
    if (!tenantId || !orderId) return res.status(400).json({ error: 'Missing tenantId or orderId' });
    await initTenant(tenantId);
    console.log('[TRACE] after initTenant, demoDatabase tenant=', JSON.stringify(demoDatabase[tenantId] || {}));
    if (USE_DEMO_MODE) {
      // Prefer sqlite finalize path
      try {
        if (SERVER_MODE === 'host') {
          // eslint-disable-next-line @typescript-eslint/no-var-requires
          const sqlite = require('./sqlite_adapter');
          try {
            sqlite.init();
            const existing = sqlite.getOrderById(tenantId, orderId);
          if (!existing) return res.status(404).json({ error: 'Order not found' });
          if (existing.status === 'completed') return res.json({ success: true, order: existing });

          // Compute points using sqlite snapshot
          const snap = sqlite.getTenantSnapshot(tenantId) || { products: [], members: [], settings: {} };
          const order = { ...existing };
          order.status = 'completed';
          order.paymentInfo = paymentInfo || {};
          order.completedAt = Date.now();

          try {
            const settings = snap.settings || {};
            if (order.memberId && settings.bonusSystemEnabled) {
              let points = 0;
              const products = snap.products || [];
              (order.items || []).forEach((item: any) => {
                const prod = products.find((p: any) => p.id === item.id);
                if (prod && prod.pointsPerUnit && prod.pointsQtyThreshold) {
                  const threshold = prod.pointsQtyThreshold || 1;
                  const perUnit = prod.pointsPerUnit || 0;
                  points += Math.floor(item.qty / threshold) * perUnit;
                }
              });
              if (points === 0) {
                const rate = settings.pointsPerDollar || 0;
                if (rate > 0) points = Math.floor((order.subtotal || 0) * rate);
              }
              points = Math.max(0, Math.floor(points));
              order.pointsEarned = points;

              // Mutate member balance in sqlite
              const members = snap.members || [];
              const m = members.find((m: any) => m.memberId === order.memberId);
              if (m) {
                const updated = { ...m, points: Math.max(0, (m.points || 0) + points - (order.pointsRedeemed || 0)) };
                sqlite.upsertMember(tenantId, updated);
                order.netPointsChange = (order.pointsEarned || 0) - (order.pointsRedeemed || 0);
              }
            }
          } catch (e) {
            console.error('Finalize points error:', e);
          }

          // Atomically finalize order
          sqlite.finalizeOrder(tenantId, orderId, order);
          return res.json({ success: true, order });
          } catch (e) {
            console.warn('[FINALIZE] sqlite path failed, falling back to memory', e && String(e));
          }
        }
      } catch (e) {}

      // Fallback: legacy in-memory finalize (kept for safety)
      const tenant = demoDatabase[tenantId];
      console.log('[TRACE] tenant.orders type=', tenant && tenant.orders && Array.isArray(tenant.orders) ? 'array' : typeof (tenant && tenant.orders));
      const idx = (tenant.orders || []).findIndex((o: any) => o.id === orderId || o.receiptNo === orderId);
      if (idx === -1) return res.status(404).json({ error: 'Order not found' });
      const order = tenant.orders[idx];
      if (order.status === 'completed') {
        // Idempotent: return existing completed order
        return res.json({ success: true, order });
      }
      // Finalize: update status and timestamp; apply any host-side logic (points)
      order.status = 'completed';
      order.paymentInfo = paymentInfo || {};
      order.completedAt = Date.now();

      // Apply points if memberId and bonus rules present in tenant.settings
      try {
        const settings = tenant.settings || {};
        if (order.memberId && settings.bonusSystemEnabled) {
          let points = 0;
          const products = tenant.products || [];
          (order.items || []).forEach((item: any) => {
            const prod = products.find((p: any) => p.id === item.id);
            if (prod && prod.pointsPerUnit && prod.pointsQtyThreshold) {
              const threshold = prod.pointsQtyThreshold || 1;
              const perUnit = prod.pointsPerUnit || 0;
              points += Math.floor(item.qty / threshold) * perUnit;
            }
          });
          if (points === 0) {
            const rate = settings.pointsPerDollar || 0;
            if (rate > 0) points = Math.floor((order.subtotal || 0) * rate);
          }
          points = Math.max(0, Math.floor(points));
          order.pointsEarned = points;

          // Mutate member balance
          const members = tenant.members || [];
          const mIdx = members.findIndex((m: any) => m.memberId === order.memberId);
          if (mIdx !== -1) {
            members[mIdx].points = Math.max(0, (members[mIdx].points || 0) + points - (order.pointsRedeemed || 0));
            order.netPointsChange = (order.pointsEarned || 0) - (order.pointsRedeemed || 0);
            tenant.members = members;
          }
        }
      } catch (e) {
        console.error('Finalize points error:', e);
      }

      tenant.orders[idx] = order;
      demoDatabase[tenantId] = tenant;
      saveDemoDB();
      return res.json({ success: true, order });
    }
    return res.status(501).json({ error: 'Not implemented in production mode' });
  } catch (err) {
    console.error('Finalize order error:', err);
    res.status(500).json({ error: 'Finalize failed' });
  }
});

/**
 * GET /api/sync/download?tenantId=xxx&since=timestamp
 * 
 * Returns data that has changed since last sync
 * 
 * Query params:
 * - tenantId: tenant identifier
 * - since: timestamp to fetch updates since (optional)
 */
console.log('[BOOT] defining route: GET /api/sync/download');
app.get('/api/sync/download', async (req, res) => {
  try {
    await recordClientActivity(req);
    const { tenantId, since } = req.query;
    const sinceTimestamp = since ? parseInt(since as string, 10) : 0;

    if (!tenantId) {
      return res.status(400).json({ error: 'Missing tenantId' });
    }

    await initTenant(tenantId as string);

    if (USE_DEMO_MODE) {
      // Demo mode: prefer sqlite snapshot when available
      try {
        if (SERVER_MODE === 'host') {
          // eslint-disable-next-line @typescript-eslint/no-var-requires
          const sqlite = require('./sqlite_adapter');
          try {
            sqlite.init();
            const snap = sqlite.getTenantSnapshot(tenantId as string) || {};
            return res.json({ success: true, tenantId, timestamp: Date.now(), data: { orders: snap.orders || [], products: snap.products || [], users: snap.users || [], settings: snap.settings || {} } });
          } catch (e) {}
        }
      } catch (e) {}

      // Fallback: Demo mode return stored data
      const tenant = demoDatabase[tenantId as string] || {};
      return res.json({ success: true, tenantId, timestamp: Date.now(), data: { orders: tenant.orders || [], products: tenant.products || [], users: tenant.users || [], settings: tenant.settings || {} } });
    }

    // PostgreSQL mode
    if (!pool) {
      return res.status(500).json({ error: 'Database not configured' });
    }

    const schemaName = `tenant_${(tenantId as string).replace(/-/g, '_')}`;

    const [ordersRes, productsRes] = await Promise.all([
      pool.query(`SELECT data FROM "${schemaName}".orders WHERE timestamp > $1`, [sinceTimestamp]),
      pool.query(`SELECT data FROM "${schemaName}".products WHERE timestamp > $1`, [sinceTimestamp]),
    ]);

    res.json({
      success: true,
      tenantId,
      timestamp: Date.now(),
      data: {
        orders: ordersRes.rows.map(r => r.data),
        products: productsRes.rows.map(r => r.data),
        users: [],
        settings: {},
      },
    });
  } catch (error) {
    console.error('Download error:', error);
    res.status(500).json({ error: 'Sync failed', details: String(error) });
  }
});

/**
 * GET /api/health
 * Health check endpoint
 */
console.log('[BOOT] defining route: GET /api/health');
app.get('/api/health', (req, res) => {
  try {
    const tenantId = (req.query as any)?.tenantId || '_global';
    let activeClients = 0;
    if (USE_DEMO_MODE) {
      const meta = (demoDatabase[tenantId] && demoDatabase[tenantId]._meta) || (demoDatabase['_global'] && demoDatabase['_global']._meta) || { clients: {} };
      const clients = meta.clients || {};
      const cutoff = Date.now() - 5 * 60 * 1000; // 5 minutes
      activeClients = Object.values(clients).filter((c: any) => (c && c.lastSeen && c.lastSeen > cutoff)).length;
    }

    return res.json({
      ok: true,
      timestamp: new Date().toISOString(),
      mode: USE_DEMO_MODE ? 'DEMO' : 'PRODUCTION',
      uptime: Math.floor(process.uptime()),
      serverId: SERVER_ID,
      networkMode: SERVER_MODE,
      isAuthoritative: SERVER_MODE === 'host',
      activeClients
    });
  } catch (e) {
    return res.status(500).json({ ok: false, error: String(e) });
  }
});

/**
 * GET /api/lan/status
 * Lightweight authoritative LAN status for clients to verify host
 */
console.log('[BOOT] defining route: GET /api/lan/status');
app.get('/api/lan/status', (req, res) => {
  try {
    return res.json({ ok: true, mode: SERVER_MODE, hostId: SERVER_ID, dbMode: USE_DEMO_MODE ? 'demo' : 'postgres', version: PACKAGE_VERSION });
  } catch (e) {
    return res.status(500).json({ ok: false, error: String(e) });
  }
});

// Root info - helpful message when someone opens the server URL in a browser
app.get('/', (req, res) => {
  try {
    res.setHeader('Content-Type', 'text/html');
    return res.send('<!doctype html><html><head><meta charset="utf-8"><title>Angel POS API</title></head><body style="font-family:Segoe UI,Arial,sans-serif;margin:40px;color:#222"><h2>Angel POS API is running</h2><p>Access the UI via the Electron App or the web client. This endpoint is not an application UI.</p></body></html>');
  } catch (e) {
    return res.status(500).send('Angel POS API is running');
  }
});

// Root route to provide a friendly message for browsers
app.get('/', (req, res) => {
  res.setHeader('Content-Type', 'text/html; charset=utf-8');
  res.send('<!doctype html><html><head><meta charset="utf-8"><title>Angel POS API</title></head><body><h2>Angel POS API is running</h2><p>Access the UI via the Electron App.</p></body></html>');
});

/**
 * GET /api/stats
 * Server statistics
 */
console.log('[BOOT] defining route: GET /api/stats');
app.get('/api/stats', (req, res) => {
  if (USE_DEMO_MODE) {
    const tenantCount = Object.keys(demoDatabase).length;
    const totalRecords = Object.values(demoDatabase).reduce(
      (sum: number, tenant: any) => sum + (tenant.orders?.length || 0) + (tenant.products?.length || 0),
      0
    );

    return res.json({
      mode: 'DEMO',
      tenants: tenantCount,
      totalRecords,
      database: 'in-memory',
    });
  }

  res.json({
    mode: 'PRODUCTION',
    database: 'PostgreSQL',
    databaseUrl: process.env.DATABASE_URL ? '***configured***' : 'not configured',
  });
});

/** Admin: get/set server mode (host|standalone) */
app.get('/api/admin/mode', (req, res) => {
  try {
    return res.json({ mode: SERVER_MODE, serverId: SERVER_ID });
  } catch (e) {
    return res.status(500).json({ error: String(e) });
  }
});

/**
 * POST /api/clients/register
 * Clients call this periodically to register their presence with the Host.
 * Body: { tenantId, clientId, role }
 */
console.log('[BOOT] defining route: POST /api/clients/register');
app.post('/api/clients/register', async (req, res) => {
  try {
    const tenantId = req.body?.tenantId || req.query?.tenantId || '_global';
    await initTenant(tenantId);
    const ip = (req.ip || req.headers['x-forwarded-for'] || req.connection?.remoteAddress || 'unknown').toString();
    const clientId = req.body?.clientId || null;
    const deviceName = req.body?.deviceName || req.body?.device || (req.headers && (req.headers['x-device-name'] || req.headers['x-device-name'.toLowerCase()])) || 'unknown';
    const userId = req.body?.userId || null;

    // Require explicit clientId, deviceName and userId for registration in LAN mode
    if (!clientId || !deviceName || !userId) {
      return res.status(400).json({ ok: false, error: 'Missing required fields: clientId, deviceName, userId', code: 'MISSING_FIELDS' });
    }

    // Ensure tenant exists and userId is valid (authoritative check)
    const foundUser = await findUserInTenant(tenantId, String(userId));
    if (!foundUser) {
      return res.status(401).json({ ok: false, error: 'User not found for tenant', code: 'USER_NOT_FOUND' });
    }

    if (!demoDatabase[tenantId]) demoDatabase[tenantId] = { ...(demoDatabase[tenantId] || {}), _meta: { clients: {} } };
    const meta = demoDatabase[tenantId]._meta || { clients: {} };
    meta.clients = meta.clients || {};
    const key = clientId || ip;
    meta.clients[key] = { clientId: clientId || null, ip, deviceName, userId, lastSeen: Date.now() };
    demoDatabase[tenantId]._meta = meta;
    try { saveDemoDB(); } catch (e) {}
    return res.json({ ok: true, client: meta.clients[key] });
  } catch (e) {
    console.error('clients.register error:', e);
    return res.status(500).json({ error: String(e) });
  }
});

/**
 * GET /api/clients/active
 * Returns a list of recently active clients for a tenant.
 * Query: ?tenantId=xxx
 */
console.log('[BOOT] defining route: GET /api/clients/active');
app.get('/api/clients/active', async (req, res) => {
  try {
    const tenantId = (req.query as any)?.tenantId || '_global';
    await initTenant(tenantId);
    const meta = (demoDatabase[tenantId] && demoDatabase[tenantId]._meta) || (demoDatabase['_global'] && demoDatabase['_global']._meta) || { clients: {} };
    const clientsObj = meta.clients || {};
    const cutoff = Date.now() - (60 * 1000 * 5); // show clients seen in the last 5 minutes
    const list = Object.keys(clientsObj).map(k => {
      const c = clientsObj[k];
      return { clientId: c.clientId || k, ip: c.ip || null, role: c.userRole || null, lastSeen: c.lastSeen || null };
    }).filter((c: any) => c.lastSeen && c.lastSeen > cutoff);
    return res.json({ ok: true, clients: list });
  } catch (e) {
    console.error('clients.active error:', e);
    return res.status(500).json({ error: String(e) });
  }
});

app.post('/api/admin/mode', (req, res) => {
  try {
    let mode = req.body && req.body.mode;
    if (mode && typeof mode === 'string') mode = mode.trim().toLowerCase();
    // Accept 'host' or 'standalone' (case-insensitive). Provide clearer error on invalid input.
    if (mode !== 'host' && mode !== 'standalone') return res.status(400).json({ error: 'Invalid mode - expected "host" or "standalone"', received: req.body && req.body.mode });
    SERVER_MODE = mode;
    // persist into demo DB meta for visibility
    try {
      if (!demoDatabase['_global']) demoDatabase['_global'] = {};
      demoDatabase['_global']._serverMode = SERVER_MODE;
      saveDemoDB();
    } catch {}
    return res.json({ ok: true, mode: SERVER_MODE });
  } catch (e) {
    return res.status(500).json({ error: String(e) });
  }
});

/**
 * Error handling middleware
 */
app.use((err: any, req: express.Request, res: express.Response, next: express.NextFunction) => {
  console.error('Error:', err);
  res.status(500).json({ error: 'Internal server error' });
});

// Temporary debug endpoint: reports whether Express router exists and lists registered routes
console.log('[BOOT] defining route: GET /__debug');
app.get('/__debug', (req, res) => {
  try {
    const router = (app as any)._router;
    const stack = router && router.stack ? (router.stack as any[]).map((layer: any) => {
      try {
        if (layer.route) {
          return { type: 'route', path: layer.route.path, methods: Object.keys(layer.route.methods || {}) };
        } else if (layer.name === 'router' && layer.handle && layer.handle.stack) {
          return { type: 'router', regexp: layer.regexp && layer.regexp.toString(), routes: (layer.handle.stack || []).map((l: any) => l.route && l.route.path) };
        } else {
          return { type: 'middleware', name: layer.name, regexp: layer.regexp && layer.regexp.toString() };
        }
      } catch (e) {
        return { error: String(e) };
      }
    }) : null;

    return res.json({ hasRouter: !!router, stack });
  } catch (e) {
    return res.status(500).json({ error: String(e) });
  }
});

/**
 * Start server
 */
console.log('[BOOT] calling app.listen');
// Temporary heartbeat to detect external termination
setInterval(() => {
  try { console.log('[HEARTBEAT] alive'); } catch (e) {}
}, 1000);
const server = app.listen(PORT, '0.0.0.0', () => {
  console.log(`
╔════════════════════════════════════════╗
║   Angel POS Sync Backend Running      ║
╚════════════════════════════════════════╝

Mode: ${USE_DEMO_MODE ? '✨ DEMO (In-Memory)' : '🗄️  PRODUCTION (PostgreSQL)'}
Port: ${PORT}
Endpoints:
  POST   /api/sync/upload    - Upload local changes
  GET    /api/sync/download  - Download server changes
  GET    /api/health         - Health check
  GET    /api/stats          - Statistics

Ready to receive sync requests from Electron clients!
  `);
  // Log registered routes for visibility (temporary)
  try {
    const stack = (app as any)._router && (app as any)._router.stack;
    console.log('Router stack debug:');
    if (!stack) {
      console.log('  _router.stack is undefined');
    } else if (!Array.isArray(stack)) {
      console.log('  _router.stack is not an array:', typeof stack);
    } else {
      stack.forEach((layer: any, idx: number) => {
        try {
          const info: any = { idx };
          info.name = layer.name;
          if (layer.route) {
            info.type = 'route';
            info.path = layer.route.path;
            info.methods = Object.keys(layer.route.methods || {}).map(m => m.toUpperCase()).join(',');
          } else if (layer.name === 'router' && layer.handle && layer.handle.stack) {
            info.type = 'router';
            info.routes = (layer.handle.stack || []).map((l: any) => ({ path: l.route && l.route.path, methods: l.route && Object.keys(l.route.methods || {}).map((m: any) => m.toUpperCase()).join(',') }));
          } else {
            info.type = 'middleware';
            info.regexp = layer.regexp && layer.regexp.toString && layer.regexp.toString();
          }
          console.log(' ', JSON.stringify(info));
        } catch (e) {
          console.log('  failed to inspect layer', idx, e);
        }
      });
    }
  } catch (e) {
    console.log('  route logging error', e);
  }
  // Also print a delayed snapshot of the router to catch any routes registered later
  try {
    const util = require('util');
    setTimeout(() => {
      try {
        console.log('Delayed _router snapshot:', util.inspect((app as any)._router, { depth: 4 }));
      } catch (e) {
        console.log('Delayed router inspect error', e);
      }
    }, 500);
  } catch (e) {
    // ignore
  }
  try {
    const addr: any = server.address && server.address();
    console.log('[DEMO] Bound address:', addr);
  } catch (e) {}

  // Startup diagnostics: print SERVER_MODE and sqlite adapter/migration state for visibility
  try {
    console.log('[STARTUP] SERVER_MODE =', SERVER_MODE);
    console.log('[STARTUP] sqlite adapter initialized =', !!adapterInitialized, adapterInitError ? ('error=' + adapterInitError) : '');
    const migratedTenants = Object.keys(tenantMigrationStatus || {});
    if (migratedTenants.length) {
      console.log('[STARTUP] tenant migration summary:');
      migratedTenants.forEach(tid => console.log('  -', tid, ':', tenantMigrationStatus[tid]));
    } else {
      console.log('[STARTUP] tenant migration summary: none');
    }
  } catch (e) {}
});

export default server;
