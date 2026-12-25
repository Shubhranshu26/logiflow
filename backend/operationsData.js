import { all, get } from "./database.js";

export const cities = [
  "Mumbai",
  "Delhi",
  "Pune",
  "Bengaluru",
  "Chennai",
  "Jaipur",
];
export const services = ["Standard", "Express", "Same-day"];
export const priorities = ["Normal", "High", "Urgent"];
export const windows = [
  "Any time",
  "Morning (9 AM–12 PM)",
  "Afternoon (12–5 PM)",
  "Evening (5–8 PM)",
];

export const getRules = () =>
  get(
    `SELECT base_charge AS baseCharge, per_kg AS perKg, per_km AS perKm, high_multiplier AS highMultiplier, urgent_multiplier AS urgentMultiplier, handling_hours AS handlingHours FROM delivery_rules WHERE id = 1`,
  );
export async function getPreferences(id) {
  return (
    (await get(
      "SELECT service, delivery_window AS deliveryWindow, instructions FROM delivery_preferences WHERE user_id = ?",
      [id],
    )) || { service: "Standard", deliveryWindow: "Any time", instructions: "" }
  );
}
export const listUsers = () =>
  all(
    `SELECT u.id, u.full_name AS name, u.email, u.role, u.is_active AS active, d.city, d.capacity, d.is_available AS available, w.name AS warehouse FROM users u LEFT JOIN delivery_agents d ON d.user_id = u.id LEFT JOIN warehouses w ON w.manager_id = u.id ORDER BY u.full_name`,
  );
export const listFleet = () =>
  all(
    `SELECT v.id, v.registration, v.vehicle_type AS type, v.payload_kg AS payload, v.city, v.status, v.agent_id AS agentId, u.full_name AS agentName FROM fleet_vehicles v LEFT JOIN users u ON u.id = v.agent_id ORDER BY v.registration`,
  );

export function predictDelivery(row, history) {
  const serviceHours = { Standard: 72, Express: 24, "Same-day": 8 }[
    row.service
  ];
  const priority = row.priority || "Normal";
  const hours = Math.ceil(row.distance / 50);
  const eta = new Date(row.eta);
  const now = Date.now();
  const terminal = ["Delivered", "Cancelled"].includes(row.status);
  const explicitDelay = ["Delayed", "Failed"].includes(row.status);
  const overdue = !terminal && eta.getTime() < now;
  const predictedAt =
    explicitDelay || overdue
      ? new Date(Math.max(now, eta.getTime()) + 4 * 3600000).toISOString()
      : row.eta;
  return {
    predictedAt,
    risk: terminal
      ? row.status
      : explicitDelay || overdue
        ? "High"
        : row.status === "Booked" || row.status === "Processing"
          ? "Moderate"
          : "Low",
    factors: [
      { name: "Service target", value: `${serviceHours} hr · ${row.service}` },
      { name: "Priority", value: priority },
      { name: "Estimated travel", value: `${row.distance} km · ${hours} hr` },
      { name: "Parcel stage", value: row.status },
      {
        name: "Warehouse processing",
        value: row.packed_at
          ? "Packaged"
          : row.received_at
            ? "Received"
            : "Awaiting preparation",
      },
      { name: "Tracking events", value: `${history.length} recorded updates` },
    ],
  };
}
