import session from "express-session";
import { get, run } from "./database.js";

const day = 24 * 60 * 60 * 1000;

function expiration(value) {
  const expires = value.cookie?.expires
    ? new Date(value.cookie.expires).getTime()
    : Date.now() + day;
  return Number.isFinite(expires) ? expires : Date.now() + day;
}

export class DatabaseSessionStore extends session.Store {
  get(id, callback) {
    get("SELECT data, expires_at FROM sessions WHERE id = ?", [id]).then(
      (record) => {
        if (!record || record.expires_at <= Date.now())
          return callback(null, null);
        try {
          callback(null, JSON.parse(record.data));
        } catch (error) {
          callback(error);
        }
      },
      callback,
    );
  }

  set(id, value, callback = () => {}) {
    run(
      `INSERT INTO sessions(id, data, expires_at) VALUES (?, ?, ?)
      ON CONFLICT(id) DO UPDATE SET data = excluded.data, expires_at = excluded.expires_at`,
      [id, JSON.stringify(value), expiration(value)],
    ).then(() => callback(null), callback);
  }

  destroy(id, callback = () => {}) {
    run("DELETE FROM sessions WHERE id = ?", [id]).then(
      () => callback(null),
      callback,
    );
  }

  touch(id, value, callback = () => {}) {
    run("UPDATE sessions SET expires_at = ? WHERE id = ?", [
      expiration(value),
      id,
    ]).then(() => callback(null), callback);
  }
}
