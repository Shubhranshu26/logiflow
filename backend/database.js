import sqlite3 from "sqlite3";
import path from "path";
import { fileURLToPath } from "url";

const directory = path.dirname(fileURLToPath(import.meta.url));
const databasePath =
  process.env.DATABASE_PATH || path.join(directory, "logistics.db");

const db = new sqlite3.Database(databasePath);
db.configure("busyTimeout", 5000);

export function run(sql, params = []) {
  return new Promise((resolve, reject) => {
    db.run(sql, params, function (error) {
      if (error) reject(error);
      else resolve({ id: this.lastID, changes: this.changes });
    });
  });
}

export function get(sql, params = []) {
  return new Promise((resolve, reject) => {
    db.get(sql, params, (error, row) => (error ? reject(error) : resolve(row)));
  });
}

export function all(sql, params = []) {
  return new Promise((resolve, reject) => {
    db.all(sql, params, (error, rows) =>
      error ? reject(error) : resolve(rows),
    );
  });
}

export function initializeDatabase() {
  return new Promise((resolve, reject) => {
    db.exec(
      `
      PRAGMA foreign_keys = ON;
      PRAGMA journal_mode = WAL;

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
    `,
      (error) => {
        if (error) reject(error);
        else {
          console.log("SQLite users and logistics tables are ready.");
          resolve();
        }
      },
    );
  });
}

export default db;
