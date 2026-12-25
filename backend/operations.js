import express from "express";
import bcrypt from "bcryptjs";
import { randomBytes } from "node:crypto";
import { get, run, withTransaction } from "./database.js";
import { requireAuth, allowRoles } from "./middleware/requireAuth.js";
import {
  cities,
  services,
  priorities,
  windows,
  getRules,
} from "./operationsData.js";
import {
  problem,
  route,
  write,
  requireShipment,
  shipmentRecord,
  shipmentHistory,
  requiredText,
  numberInRange,
  optionalId,
  warehouseOptions,
  agentOptions,
} from "./logistics.js";

const router = express.Router();
router.use(requireAuth);
const admin = allowRoles("admin");
const roles = ["customer", "warehouse_manager", "delivery_agent"];
const activeShipmentSql = "status NOT IN ('Delivered', 'Cancelled', 'Failed')";

function flag(value) {
  return value === true || value === 1 || value === "true" || value === "1"
    ? 1
    : 0;
}
function city(value) {
  if (!cities.includes(value)) throw problem(400, "Choose a supported city.");
  return value;
}
function integer(value, name, min, max) {
  const result = numberInRange(value, name, min, max);
  if (!Number.isInteger(result))
    throw problem(400, `${name} must be a whole number.`);
  return result;
}
function email(value) {
  const address = requiredText(value, "email", 254).toLowerCase();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(address))
    throw problem(400, "Enter a valid email address.");
  return address;
}

router.post(
  "/users",
  admin,
  route(async (request, response) => {
    const { name, role, password, capacity, available } = request.body || {};
    if (!roles.includes(role))
      throw problem(400, "Choose a supported account role.");
    if (
      typeof password !== "string" ||
      password.length < 8 ||
      Buffer.byteLength(password) > 72
    )
      throw problem(
        400,
        "Enter a password containing at least 8 characters and at most 72 bytes.",
      );
    const fullName = requiredText(name, "full name", 100);
    const address = email(request.body.email);
    const passwordHash = await bcrypt.hash(password, 12);
    const agentCity =
      role === "delivery_agent" ? city(request.body.city) : null;
    const agentCapacity =
      role === "delivery_agent"
        ? integer(capacity, "Agent parcel capacity", 1, 1000)
        : null;
    const result = await write(() =>
      withTransaction(async () => {
        if (await get("SELECT id FROM users WHERE email = ?", [address]))
          throw problem(409, "Email already exists.");
        const user = await run(
          "INSERT INTO users(full_name,email,password_hash,role) VALUES(?,?,?,?)",
          [fullName, address, passwordHash, role],
        );
        if (role === "delivery_agent")
          await run(
            "INSERT INTO delivery_agents(user_id,city,capacity,is_available) VALUES(?,?,?,?)",
            [user.id, agentCity, agentCapacity, flag(available)],
          );
        return user.id;
      }),
    );
    response.status(201).json({ id: result, message: "Account created." });
  }),
);

router.patch(
  "/users/:id",
  admin,
  route(async (request, response) => {
    const id = optionalId(request.params.id);
    await write(() =>
      withTransaction(async () => {
        const user = await get("SELECT * FROM users WHERE id = ?", [id]);
        if (!user || user.role === "admin")
          throw problem(404, "Editable user not found.");
        const active = flag(request.body.active);
        if (
          !active &&
          user.role === "delivery_agent" &&
          (await get(
            `SELECT id FROM shipments WHERE agent_id = ? AND ${activeShipmentSql} LIMIT 1`,
            [id],
          ))
        )
          throw problem(
            409,
            "Reassign active shipments before disabling this agent.",
          );
        if (
          !active &&
          user.role === "warehouse_manager" &&
          (await get(
            "SELECT id FROM warehouses WHERE manager_id = ? AND is_active = 1",
            [id],
          ))
        )
          throw problem(
            409,
            "Reassign the operational warehouse before disabling its manager.",
          );
        await run(
          "UPDATE users SET full_name = ?, is_active = ? WHERE id = ?",
          [requiredText(request.body.name, "full name", 100), active, id],
        );
        if (user.role === "delivery_agent") {
          const capacity = integer(
            request.body.capacity,
            "Parcel capacity",
            1,
            1000,
          );
          const count = await get(
            `SELECT COUNT(*) AS n FROM shipments WHERE agent_id = ? AND ${activeShipmentSql}`,
            [id],
          );
          if (capacity < count.n)
            throw problem(
              409,
              "Capacity cannot be less than the active workload.",
            );
          await run(
            "UPDATE delivery_agents SET city = ?, capacity = ?, is_available = ? WHERE user_id = ?",
            [
              city(request.body.city),
              capacity,
              flag(request.body.available),
              id,
            ],
          );
        }
      }),
    );
    response.json({ message: "Account updated." });
  }),
);

async function saveWarehouse(body, id) {
  const name = requiredText(body.name, "warehouse name", 100);
  const location = requiredText(body.location, "warehouse address", 300);
  const area = city(body.city);
  const capacity = integer(body.capacity, "Warehouse capacity", 1, 100000);
  const manager = optionalId(body.managerId);
  const active = flag(body.active);
  const existing = id
    ? (await warehouseOptions()).find((w) => w.id === id)
    : null;
  if (id && !existing) throw problem(404, "Warehouse not found.");
  if (existing && capacity < existing.occupied)
    throw problem(
      409,
      "Capacity cannot be less than the current storage occupancy.",
    );
  if (existing?.occupied && (!active || !manager))
    throw problem(
      409,
      "Move occupied parcels before closing or leaving this warehouse unmanaged.",
    );
  if (manager) {
    const user = await get(
      "SELECT id FROM users WHERE id = ? AND role = 'warehouse_manager' AND is_active = 1",
      [manager],
    );
    if (!user) throw problem(400, "Select an active warehouse manager.");
    if (
      await get("SELECT id FROM warehouses WHERE manager_id = ? AND id <> ?", [
        manager,
        id || 0,
      ])
    )
      throw problem(409, "This manager already has a warehouse.");
  }
  if (
    await get("SELECT id FROM warehouses WHERE name = ? AND id <> ?", [
      name,
      id || 0,
    ])
  )
    throw problem(409, "Warehouse name already exists.");
  if (id)
    await run(
      "UPDATE warehouses SET name=?,city=?,location=?,capacity=?,manager_id=?,is_active=? WHERE id=?",
      [name, area, location, capacity, manager, active, id],
    );
  else
    id = (
      await run(
        "INSERT INTO warehouses(name,city,location,capacity,manager_id,is_active) VALUES(?,?,?,?,?,?)",
        [name, area, location, capacity, manager, active],
      )
    ).id;
  return id;
}
router.post(
  "/warehouses",
  admin,
  route(async (request, response) => {
    response
      .status(201)
      .json({ id: await write(() => saveWarehouse(request.body || {}, null)) });
  }),
);
router.patch(
  "/warehouses/:id",
  admin,
  route(async (request, response) => {
    response.json({
      id: await write(() =>
        saveWarehouse(request.body || {}, optionalId(request.params.id)),
      ),
    });
  }),
);

async function saveVehicle(body, id) {
  const registration = requiredText(
    body.registration,
    "registration number",
    25,
  ).toUpperCase();
  if (
    !["Motorcycle", "Van", "Truck"].includes(body.type) ||
    !["Available", "In service", "Maintenance"].includes(body.status)
  )
    throw problem(400, "Choose a vehicle type and status.");
  const payload = numberInRange(body.payload, "Payload (kg)", 1, 50000);
  const area = city(body.city);
  const agent = optionalId(body.agentId);
  const current = id
    ? await get("SELECT * FROM fleet_vehicles WHERE id = ?", [id])
    : null;
  if (id && !current) throw problem(404, "Vehicle not found.");
  if (
    await get(
      "SELECT id FROM fleet_vehicles WHERE registration = ? AND id <> ?",
      [registration, id || 0],
    )
  )
    throw problem(409, "Registration already exists.");
  if (agent) {
    if (
      !(await get(
        "SELECT d.user_id FROM delivery_agents d JOIN users u ON u.id=d.user_id WHERE d.user_id=? AND u.is_active=1",
        [agent],
      ))
    )
      throw problem(400, "Choose an active delivery agent.");
    if (
      await get("SELECT id FROM fleet_vehicles WHERE agent_id=? AND id<>?", [
        agent,
        id || 0,
      ])
    )
      throw problem(409, "This agent already has a vehicle.");
    if (
      await get(
        `SELECT id FROM shipments WHERE agent_id=? AND ${activeShipmentSql} AND weight>?`,
        [agent, payload],
      )
    )
      throw problem(
        409,
        "Vehicle payload is too low for an assigned shipment.",
      );
  }
  if (
    current?.agent_id &&
    (body.status === "Maintenance" || current.agent_id !== agent) &&
    (await get(
      `SELECT id FROM shipments WHERE agent_id=? AND status IN ('In transit','Out for delivery','Delayed')`,
      [current.agent_id],
    ))
  )
    throw problem(
      409,
      "Finish or reassign in-transit deliveries before removing the vehicle.",
    );
  if (id)
    await run(
      "UPDATE fleet_vehicles SET registration=?,vehicle_type=?,payload_kg=?,city=?,status=?,agent_id=? WHERE id=?",
      [registration, body.type, payload, area, body.status, agent, id],
    );
  else
    id = (
      await run(
        "INSERT INTO fleet_vehicles(registration,vehicle_type,payload_kg,city,status,agent_id) VALUES(?,?,?,?,?,?)",
        [registration, body.type, payload, area, body.status, agent],
      )
    ).id;
  return id;
}
router.post(
  "/fleet",
  admin,
  route(async (request, response) => {
    response
      .status(201)
      .json({ id: await write(() => saveVehicle(request.body || {}, null)) });
  }),
);
router.patch(
  "/fleet/:id",
  admin,
  route(async (request, response) => {
    response.json({
      id: await write(() =>
        saveVehicle(request.body || {}, optionalId(request.params.id)),
      ),
    });
  }),
);

router.patch(
  "/rules",
  admin,
  route(async (request, response) => {
    const body = request.body || {};
    const values = [
      numberInRange(body.baseCharge, "Base charge", 0, 10000),
      numberInRange(body.perKg, "Weight rate", 0, 10000),
      numberInRange(body.perKm, "Distance rate", 0, 1000),
      numberInRange(body.highMultiplier, "High priority multiplier", 1, 10),
      numberInRange(body.urgentMultiplier, "Urgent priority multiplier", 1, 10),
      numberInRange(body.handlingHours, "Handling hours", 0, 72),
    ];
    if (values[4] < values[3])
      throw problem(
        400,
        "Urgent priority multiplier must be at least the high priority multiplier.",
      );
    await write(() =>
      run(
        "UPDATE delivery_rules SET base_charge=?,per_kg=?,per_km=?,high_multiplier=?,urgent_multiplier=?,handling_hours=? WHERE id=1",
        values,
      ),
    );
    response.json({ message: "New booking rules saved." });
  }),
);
router.patch(
  "/preferences",
  allowRoles("customer"),
  route(async (request, response) => {
    const { service, deliveryWindow, instructions } = request.body || {};
    if (
      !services.includes(service) ||
      !windows.includes(deliveryWindow) ||
      typeof instructions !== "string" ||
      instructions.length > 500
    )
      throw problem(400, "Enter valid delivery preferences.");
    await write(() =>
      run(
        "INSERT INTO delivery_preferences(user_id,service,delivery_window,instructions) VALUES(?,?,?,?) ON CONFLICT(user_id) DO UPDATE SET service=excluded.service,delivery_window=excluded.delivery_window,instructions=excluded.instructions",
        [request.account.id, service, deliveryWindow, instructions.trim()],
      ),
    );
    response.json({ message: "Preferences saved." });
  }),
);
router.patch(
  "/shipments/:id/priority",
  admin,
  route(async (request, response) => {
    const { priority } = request.body || {};
    if (!priorities.includes(priority))
      throw problem(400, "Choose a valid priority.");
    const row = await write(async () => {
      const s = await requireShipment(request.account, request.params.id);
      if (["Delivered", "Cancelled", "Failed"].includes(s.status))
        throw problem(409, "Shipment is closed.");
      await run(
        "UPDATE shipments SET priority=?,updated_at=CURRENT_TIMESTAMP WHERE id=?",
        [priority, s.id],
      );
      return requireShipment(request.account, s.id);
    });
    response.json({
      shipment: shipmentRecord(
        row,
        await shipmentHistory(row.id),
        request.account,
      ),
    });
  }),
);
router.patch(
  "/shipments/:id/operation",
  allowRoles("warehouse_manager", "delivery_agent"),
  route(async (request, response) => {
    const { operation } = request.body || {};
    const row = await write(async () => {
      const s = await requireShipment(request.account, request.params.id);
      const record = shipmentRecord(s, [], request.account);
      if (!record.allowedOperations.includes(operation))
        throw problem(
          409,
          "This processing step is not available for this shipment.",
        );
      const field = {
        receive: "received_at",
        pack: "packed_at",
        pickup: "picked_up_at",
      }[operation];
      await run(
        `UPDATE shipments SET ${field}=CURRENT_TIMESTAMP,updated_at=CURRENT_TIMESTAMP WHERE id=?`,
        [s.id],
      );
      return requireShipment(request.account, s.id);
    });
    response.json({
      shipment: shipmentRecord(
        row,
        await shipmentHistory(row.id),
        request.account,
      ),
    });
  }),
);
router.post(
  "/support/:id/return",
  admin,
  route(async (request, response) => {
    const row = await write(() =>
      withTransaction(async () => {
        const support = await get(
          "SELECT * FROM support_requests WHERE id=? AND request_type='Return request' AND status='Open'",
          [request.params.id],
        );
        if (!support) throw problem(404, "Open return request not found.");
        const original = await requireShipment(
          request.account,
          support.shipment_id,
        );
        if (
          original.status !== "Delivered" ||
          original.return_of_id ||
          (await get("SELECT id FROM shipments WHERE return_of_id=?", [
            original.id,
          ]))
        )
          throw problem(409, "This shipment is not eligible for a new return.");
        const rules = await getRules();
        const id = `LF-${randomBytes(8).toString("hex").toUpperCase()}`;
        const charge = Math.round(
          rules.baseCharge +
            original.weight * rules.perKg +
            original.distance * rules.perKm,
        );
        const eta = new Date(
          Date.now() +
            Math.max(72, original.distance / 50 + rules.handlingHours) *
              3600000,
        ).toISOString();
        await run(
          `INSERT INTO shipments(id,customer_id,sender,recipient,origin,destination,origin_address,destination_address,weight,distance,dimensions,category,service,charge,eta,return_of_id) VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)`,
          [
            id,
            original.customer_id,
            original.recipient,
            original.sender,
            original.destination,
            original.origin,
            original.destination_address,
            original.origin_address,
            original.weight,
            original.distance,
            original.dimensions,
            original.category,
            "Standard",
            charge,
            eta,
            original.id,
          ],
        );
        await run(
          "UPDATE support_requests SET status='Resolved',return_shipment_id=? WHERE id=?",
          [id, support.id],
        );
        await run(
          "INSERT INTO shipment_events(shipment_id,status) VALUES (?,'Return approved')",
          [original.id],
        );
        return requireShipment(request.account, id);
      }),
    );
    response
      .status(201)
      .json({
        shipment: shipmentRecord(
          row,
          await shipmentHistory(row.id),
          request.account,
        ),
      });
  }),
);

export default router;
