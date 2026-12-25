import { createClient } from "@libsql/client";
import { AsyncLocalStorage } from "node:async_hooks";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const directory = path.dirname(fileURLToPath(import.meta.url));
const transactions = new AsyncLocalStorage();
let client;

function getClient() {
  if (!client) {
    const url = process.env.TURSO_DATABASE_URL;
    const authToken = process.env.TURSO_AUTH_TOKEN;
    if (process.env.VERCEL && (!url || !authToken))
      throw new Error("Turso database connection is missing.");
    const databasePath =
      process.env.DATABASE_PATH || path.join(directory, "logistics.db");
    client = createClient(
      url
        ? { url, authToken }
        : { url: pathToFileURL(path.resolve(databasePath)).href },
    );
  }
  return client;
}

function connection() {
  return transactions.getStore() || getClient();
}

export async function run(sql, params = []) {
  const result = await connection().execute({ sql, args: params });
  return {
    id: result.lastInsertRowid == null ? null : Number(result.lastInsertRowid),
    changes: result.rowsAffected,
  };
}

export async function get(sql, params = []) {
  const result = await connection().execute({ sql, args: params });
  return result.rows[0];
}

export async function all(sql, params = []) {
  const result = await connection().execute({ sql, args: params });
  return result.rows;
}

// Share the same transaction across helper calls. The database serializes writes
// even when multiple serverless instances handle requests concurrently.
export async function withTransaction(task) {
  if (transactions.getStore()) return task();
  const transaction = await getClient().transaction("write");
  try {
    const result = await transactions.run(transaction, task);
    await transaction.commit();
    return result;
  } finally {
    if (!transaction.closed) transaction.close();
  }
}

export async function initializeDatabase() {
  if (!process.env.TURSO_DATABASE_URL)
    await getClient().execute("PRAGMA journal_mode = WAL");
  await withTransaction(async () => {
    await connection().executeMultiple(`
      CREATE TABLE IF NOT EXISTS users (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        full_name TEXT NOT NULL,
        email TEXT UNIQUE NOT NULL,
        password_hash TEXT NOT NULL,
        role TEXT NOT NULL DEFAULT 'customer' CHECK(role IN ('admin', 'customer', 'warehouse_manager', 'delivery_agent')),
        is_active INTEGER NOT NULL DEFAULT 1,
        created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
      );

      CREATE TABLE IF NOT EXISTS warehouses (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        name TEXT NOT NULL UNIQUE,
        city TEXT NOT NULL,
        location TEXT NOT NULL,
        capacity INTEGER NOT NULL CHECK(capacity > 0),
        manager_id INTEGER UNIQUE REFERENCES users(id),
        is_active INTEGER NOT NULL DEFAULT 1
      );

      CREATE TABLE IF NOT EXISTS delivery_agents (
        user_id INTEGER PRIMARY KEY REFERENCES users(id),
        city TEXT NOT NULL,
        capacity INTEGER NOT NULL CHECK(capacity > 0),
        is_available INTEGER NOT NULL DEFAULT 1
      );

      CREATE TABLE IF NOT EXISTS shipments (
        id TEXT PRIMARY KEY,
        customer_id INTEGER NOT NULL REFERENCES users(id),
        sender TEXT NOT NULL,
        recipient TEXT NOT NULL,
        origin TEXT NOT NULL,
        destination TEXT NOT NULL,
        origin_address TEXT NOT NULL,
        destination_address TEXT NOT NULL,
        weight REAL NOT NULL CHECK(weight > 0),
        distance REAL NOT NULL CHECK(distance > 0),
        dimensions TEXT NOT NULL,
        category TEXT NOT NULL,
        service TEXT NOT NULL CHECK(service IN ('Standard', 'Express', 'Same-day')),
        charge INTEGER NOT NULL CHECK(charge >= 0),
        status TEXT NOT NULL DEFAULT 'Booked' CHECK(status IN ('Booked', 'Processing', 'Ready for dispatch', 'In transit', 'Out for delivery', 'Delivered', 'Delayed', 'Cancelled', 'Failed')),
        warehouse_id INTEGER REFERENCES warehouses(id),
        agent_id INTEGER REFERENCES delivery_agents(user_id),
        eta TEXT NOT NULL,
        proof TEXT,
        remarks TEXT,
        created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
        updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
      );

      CREATE TABLE IF NOT EXISTS shipment_events (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        shipment_id TEXT NOT NULL REFERENCES shipments(id),
        status TEXT NOT NULL,
        occurred_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
      );

      CREATE TABLE IF NOT EXISTS support_requests (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        user_id INTEGER NOT NULL REFERENCES users(id),
        shipment_id TEXT NOT NULL REFERENCES shipments(id),
        request_type TEXT NOT NULL CHECK(request_type IN ('Shipment issue', 'Return request', 'Delivery failure', 'Other')),
        description TEXT NOT NULL,
        status TEXT NOT NULL DEFAULT 'Open' CHECK(status IN ('Open', 'Resolved')),
        created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
      );

      CREATE TABLE IF NOT EXISTS delivery_preferences (
        user_id INTEGER PRIMARY KEY REFERENCES users(id),
        service TEXT NOT NULL DEFAULT 'Standard' CHECK(service IN ('Standard', 'Express', 'Same-day')),
        delivery_window TEXT NOT NULL DEFAULT 'Any time',
        instructions TEXT NOT NULL DEFAULT ''
      );

      CREATE TABLE IF NOT EXISTS fleet_vehicles (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        registration TEXT NOT NULL UNIQUE,
        vehicle_type TEXT NOT NULL CHECK(vehicle_type IN ('Motorcycle', 'Van', 'Truck')),
        payload_kg REAL NOT NULL CHECK(payload_kg > 0),
        city TEXT NOT NULL,
        status TEXT NOT NULL DEFAULT 'Available' CHECK(status IN ('Available', 'In service', 'Maintenance')),
        agent_id INTEGER UNIQUE REFERENCES delivery_agents(user_id)
      );

      CREATE TABLE IF NOT EXISTS delivery_rules (
        id INTEGER PRIMARY KEY CHECK(id = 1),
        base_charge REAL NOT NULL DEFAULT 65 CHECK(base_charge >= 0),
        per_kg REAL NOT NULL DEFAULT 35 CHECK(per_kg >= 0),
        per_km REAL NOT NULL DEFAULT 0.6 CHECK(per_km >= 0),
        high_multiplier REAL NOT NULL DEFAULT 1.15 CHECK(high_multiplier >= 1),
        urgent_multiplier REAL NOT NULL DEFAULT 1.3 CHECK(urgent_multiplier >= 1),
        handling_hours REAL NOT NULL DEFAULT 4 CHECK(handling_hours >= 0)
      );
      INSERT OR IGNORE INTO delivery_rules(id) VALUES (1);

      CREATE TABLE IF NOT EXISTS sessions (
        id TEXT PRIMARY KEY,
        data TEXT NOT NULL,
        expires_at INTEGER NOT NULL
      );
      CREATE INDEX IF NOT EXISTS sessions_expiry ON sessions(expires_at);

      CREATE INDEX IF NOT EXISTS shipments_customer ON shipments(customer_id);
      CREATE INDEX IF NOT EXISTS shipments_warehouse ON shipments(warehouse_id, status);
      CREATE INDEX IF NOT EXISTS shipments_agent ON shipments(agent_id, status);
      CREATE INDEX IF NOT EXISTS shipment_events_shipment ON shipment_events(shipment_id, id);
      CREATE INDEX IF NOT EXISTS support_requests_user ON support_requests(user_id);

      CREATE TRIGGER IF NOT EXISTS shipment_created
      AFTER INSERT ON shipments
      BEGIN
        INSERT INTO shipment_events(shipment_id, status, occurred_at) VALUES (NEW.id, NEW.status, NEW.created_at);
      END;

      CREATE TRIGGER IF NOT EXISTS shipment_status_changed
      AFTER UPDATE OF status ON shipments
      WHEN OLD.status <> NEW.status
      BEGIN
        INSERT INTO shipment_events(shipment_id, status) VALUES (NEW.id, NEW.status);
      END;
    `);
    // Additive migrations preserve shipment records created by earlier project versions.
    const shipmentColumns = new Set(
      (await all("PRAGMA table_info(shipments)")).map((column) => column.name),
    );
    const columns = {
      priority:
        "TEXT NOT NULL DEFAULT 'Normal' CHECK(priority IN ('Normal', 'High', 'Urgent'))",
      delivery_window: "TEXT NOT NULL DEFAULT 'Any time'",
      delivery_instructions: "TEXT NOT NULL DEFAULT ''",
      received_at: "TEXT",
      packed_at: "TEXT",
      picked_up_at: "TEXT",
      return_of_id: "TEXT REFERENCES shipments(id)",
    };
    for (const [name, definition] of Object.entries(columns)) {
      if (!shipmentColumns.has(name))
        await run(`ALTER TABLE shipments ADD COLUMN ${name} ${definition}`);
    }
    const supportColumns = new Set(
      (await all("PRAGMA table_info(support_requests)")).map(
        (column) => column.name,
      ),
    );
    if (!supportColumns.has("return_shipment_id"))
      await run(
        "ALTER TABLE support_requests ADD COLUMN return_shipment_id TEXT REFERENCES shipments(id)",
      );
    await run(
      "CREATE UNIQUE INDEX IF NOT EXISTS shipments_return_of ON shipments(return_of_id) WHERE return_of_id IS NOT NULL",
    );
    await run(`CREATE TRIGGER IF NOT EXISTS shipment_warehouse_assigned AFTER UPDATE OF warehouse_id ON shipments
    WHEN NEW.warehouse_id IS NOT OLD.warehouse_id AND NEW.warehouse_id IS NOT NULL BEGIN INSERT INTO shipment_events(shipment_id,status) VALUES (NEW.id,'Warehouse assigned'); END`);
    await run(`CREATE TRIGGER IF NOT EXISTS shipment_agent_assigned AFTER UPDATE OF agent_id ON shipments
    WHEN NEW.agent_id IS NOT OLD.agent_id AND NEW.agent_id IS NOT NULL BEGIN INSERT INTO shipment_events(shipment_id,status) VALUES (NEW.id,'Agent assigned'); END`);
    for (const [field, event] of [
      ["received_at", "Received & verified"],
      ["packed_at", "Packaged"],
      ["picked_up_at", "Picked up"],
    ]) {
      await run(
        `CREATE TRIGGER IF NOT EXISTS shipment_${field}_updated AFTER UPDATE OF ${field} ON shipments WHEN NEW.${field} IS NOT NULL AND NEW.${field} IS NOT OLD.${field} BEGIN INSERT INTO shipment_events(shipment_id,status) VALUES (NEW.id,'${event}'); END`,
      );
    }
  });
  console.log("SQLite-compatible logistics tables are ready.");
}
