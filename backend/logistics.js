import { estimateDistance, deliveryHours } from "../shared/routeEstimate.mjs";
import express from "express";
import { randomBytes } from "node:crypto";
import { all, get, run, withTransaction } from "./database.js";
import { requireAuth, allowRoles } from "./middleware/requireAuth.js";
import { planRoutes } from "./routing.js";
import {
  cities,
  priorities,
  windows,
  getRules,
  getPreferences,
  listUsers,
  listFleet,
  predictDelivery,
} from "./operationsData.js";

const router = express.Router();
const serviceMultipliers = { Standard: 1, Express: 1.5, "Same-day": 2 };
const categories = ["General", "Documents", "Fragile", "Electronics"];
const terminalStatuses = ["Delivered", "Cancelled", "Failed"];
const preDispatch = ["Booked", "Processing", "Ready for dispatch"];
const occupiedStatuses = "('Booked', 'Processing', 'Ready for dispatch')";
const activeStatuses =
  "('Booked', 'Processing', 'Ready for dispatch', 'In transit', 'Out for delivery', 'Delayed')";

function problem(status, message) {
  const error = new Error(message);
  error.status = status;
  return error;
}
function route(handler) {
  return (request, response, next) =>
    Promise.resolve(handler(request, response)).catch(next);
}

// Serialize logistics mutations so simultaneous assignments cannot oversubscribe an agent or warehouse.
let writeQueue = Promise.resolve();
function write(task) {
  const result = writeQueue.then(() => withTransaction(task));
  writeQueue = result.catch(() => {});
  return result;
}

function shipmentScope(account) {
  if (account.role === "admin") return { sql: "1=1", params: [] };
  if (account.role === "customer")
    return { sql: "s.customer_id = ?", params: [account.id] };
  if (account.role === "warehouse_manager")
    return { sql: "w.manager_id = ?", params: [account.id] };
  if (account.role === "delivery_agent")
    return { sql: "s.agent_id = ?", params: [account.id] };
  return { sql: "1=0", params: [] };
}

const shipmentQuery = `SELECT s.*, w.name AS warehouse_name, a.full_name AS agent_name
  FROM shipments s LEFT JOIN warehouses w ON w.id = s.warehouse_id
  LEFT JOIN users a ON a.id = s.agent_id`;

function allowedStatuses(account, shipment) {
  const { role } = account;
  const { status } = shipment;
  if (role === "customer" && preDispatch.includes(status)) return ["Cancelled"];
  if (role === "admin") {
    if (status === "Booked") return ["Processing", "Cancelled"];
    if (status === "Failed") return ["Ready for dispatch", "Cancelled"];
    if (["In transit", "Out for delivery"].includes(status)) return ["Delayed"];
  }
  if (role === "warehouse_manager") {
    if (status === "Processing" && shipment.received_at && shipment.packed_at)
      return ["Ready for dispatch"];
    if (status === "Ready for dispatch") return ["In transit"];
  }
  if (role === "delivery_agent") {
    if (["In transit", "Delayed"].includes(status) && shipment.picked_up_at)
      return ["Out for delivery"];
    if (status === "Out for delivery") return ["Delivered", "Failed"];
  }
  return [];
}

function formatDate(value) {
  const date = new Date(
    value.includes("T") ? value : `${value.replace(" ", "T")}Z`,
  );
  return new Intl.DateTimeFormat("en-IN", {
    day: "numeric",
    month: "short",
    year: "numeric",
    timeZone: "Asia/Kolkata",
  }).format(date);
}
function shipmentRecord(row, history, account) {
  const record = {
    id: row.id,
    shipmentNumber: `SHP-${row.id.slice(3)}`,
    status: row.status,
    priority: row.priority,
    prediction: predictDelivery(row, history),
    origin: row.origin,
    destination: row.destination,
    service: row.service,
    warehouse: row.warehouse_name || "Unassigned",
    date: formatDate(row.created_at),
    eta: formatDate(row.eta),
    etaAt: row.eta,
    history,
  };
  if (!account) return record;
  return {
    ...record,
    sender: row.sender,
    recipient: row.recipient,
    originAddress: row.origin_address,
    destinationAddress: row.destination_address,
    weight: row.weight,
    distance: row.distance,
    dimensions: row.dimensions,
    category: row.category,
    charge: row.charge,
    warehouseId: row.warehouse_id,
    agentId: row.agent_id,
    agent: row.agent_name || "Unassigned",
    proof: row.proof,
    remarks: row.remarks,
    createdAt: row.created_at,
    receivedAt: row.received_at,
    packedAt: row.packed_at,
    pickedUpAt: row.picked_up_at,
    deliveryWindow: row.delivery_window,
    deliveryInstructions: row.delivery_instructions,
    returnOf: row.return_of_id,
    allowedOperations:
      account.role === "warehouse_manager" && row.status === "Processing"
        ? !row.received_at
          ? ["receive"]
          : !row.packed_at
            ? ["pack"]
            : []
        : account.role === "delivery_agent" &&
            ["In transit", "Delayed"].includes(row.status) &&
            !row.picked_up_at
          ? ["pickup"]
          : [],
    allowedStatuses: allowedStatuses(account, row),
    canAssign:
      account.role === "admin" && !terminalStatuses.includes(row.status),
  };
}
function eventRecord(row) {
  return {
    id: row.id,
    shipmentId: row.shipment_id,
    status: row.status,
    occurredAt: `${row.occurred_at.replace(" ", "T")}Z`,
  };
}
async function shipmentHistory(id) {
  const events = await all(
    "SELECT * FROM shipment_events WHERE shipment_id = ? ORDER BY occurred_at, id",
    [id],
  );
  return events.map(eventRecord);
}
async function requireShipment(account, id) {
  const scope = shipmentScope(account);
  const row = await get(`${shipmentQuery} WHERE s.id = ? AND ${scope.sql}`, [
    id.toUpperCase(),
    ...scope.params,
  ]);
  if (!row) throw problem(404, "Shipment not found in your workspace.");
  return row;
}

async function warehouseOptions() {
  return all(`SELECT w.id, w.name, w.city, w.location, w.capacity, w.manager_id AS managerId,
    w.is_active AS active, m.is_active AS managerActive, COUNT(s.id) AS occupied,
    CASE WHEN w.is_active = 1 THEN 'Operational' ELSE 'Inactive' END AS status
    FROM warehouses w LEFT JOIN users m ON m.id = w.manager_id LEFT JOIN shipments s ON s.warehouse_id = w.id AND s.status IN ${occupiedStatuses}
    GROUP BY w.id ORDER BY w.name`);
}
async function agentOptions() {
  return all(`SELECT a.user_id AS id, u.full_name AS name, a.city, a.capacity, a.is_available AS available,
    u.is_active AS active, v.registration AS vehicle, v.status AS vehicleStatus, v.payload_kg AS vehiclePayload, COUNT(s.id) AS workload
    FROM delivery_agents a JOIN users u ON u.id = a.user_id LEFT JOIN fleet_vehicles v ON v.agent_id = a.user_id
    LEFT JOIN shipments s ON s.agent_id = a.user_id AND s.status IN ${activeStatuses}
    GROUP BY a.user_id ORDER BY u.full_name`);
}
function chooseWarehouse(warehouses, shipment) {
  return warehouses
    .filter(
      (item) =>
        item.active &&
        item.managerId &&
        item.managerActive &&
        item.occupied -
          (item.id === shipment.warehouse_id &&
          preDispatch.includes(shipment.status)
            ? 1
            : 0) <
          item.capacity,
    )
    .sort(
      (a, b) =>
        Number(b.city === shipment.origin) -
          Number(a.city === shipment.origin) ||
        a.occupied / a.capacity - b.occupied / b.capacity,
    )[0];
}
function chooseAgent(agents, shipment) {
  return agents
    .filter(
      (item) =>
        item.active &&
        item.available &&
        item.vehicleStatus !== "Maintenance" &&
        (!item.vehiclePayload || item.vehiclePayload >= shipment.weight) &&
        item.workload -
          (item.id === shipment.agent_id &&
          !terminalStatuses.includes(shipment.status)
            ? 1
            : 0) <
          item.capacity,
    )
    .sort(
      (a, b) =>
        Number(b.city === shipment.destination) -
          Number(a.city === shipment.destination) ||
        Number(b.city === shipment.origin) -
          Number(a.city === shipment.origin) ||
        a.workload / a.capacity - b.workload / b.capacity,
    )[0];
}
function requireWarehouse(warehouses, id, shipment) {
  const storage = warehouses.find((item) => item.id === id);
  const reserved =
    storage?.id === shipment.warehouse_id &&
    preDispatch.includes(shipment.status)
      ? 1
      : 0;
  if (
    !storage ||
    !storage.active ||
    !storage.managerId ||
    !storage.managerActive ||
    storage.occupied - reserved >= storage.capacity
  )
    throw problem(
      409,
      "Select an operational warehouse with available capacity and a manager.",
    );
  return storage.id;
}
function requireAgent(agents, id, shipment) {
  const agent = agents.find((item) => item.id === id);
  const reserved =
    agent?.id === shipment.agent_id &&
    !terminalStatuses.includes(shipment.status)
      ? 1
      : 0;
  if (
    !agent ||
    !agent.active ||
    !agent.available ||
    agent.vehicleStatus === "Maintenance" ||
    (agent.vehiclePayload && agent.vehiclePayload < shipment.weight) ||
    agent.workload - reserved >= agent.capacity
  )
    throw problem(
      409,
      "Select an available delivery agent with spare capacity.",
    );
  return agent.id;
}

function requiredText(value, name, limit = 200) {
  if (typeof value !== "string" || !value.trim() || value.trim().length > limit)
    throw problem(400, `Enter a valid ${name} (up to ${limit} characters).`);
  return value.trim();
}
function numberInRange(value, name, min, max) {
  if (typeof value !== "number" && typeof value !== "string")
    throw problem(400, `Enter a valid ${name}.`);
  const number = Number(value);
  if (!Number.isFinite(number) || number < min || number > max)
    throw problem(400, `${name} must be between ${min} and ${max}.`);
  return number;
}
function bookingDetails(body, rules) {
  const sender = requiredText(body.sender, "sender name", 100);
  const recipient = requiredText(body.recipient, "recipient name", 100);
  if (!cities.includes(body.origin) || !cities.includes(body.destination))
    throw problem(400, "Choose a supported pickup and destination city.");
  const originAddress = requiredText(body.originAddress, "pickup address", 500);
  const destinationAddress = requiredText(
    body.destinationAddress,
    "delivery address",
    500,
  );
  const weight = numberInRange(body.weight, "Weight", 0.1, 100);
  const distance = numberInRange(body.distance ?? estimateDistance(body.origin, body.destination), "Distance", 1, 5000);
  if (body.origin === body.destination && distance > 100)
    throw problem(400, "Check the estimated distance for this local shipment.");
  const dimensions = requiredText(body.dimensions, "dimensions", 100);
  if (!categories.includes(body.category))
    throw problem(400, "Choose a parcel category.");
  if (!Object.hasOwn(serviceMultipliers, body.service))
    throw problem(400, "Choose a valid delivery service.");
  const priority = body.priority || "Normal";
  if (!priorities.includes(priority))
    throw problem(400, "Choose a valid priority.");
  const deliveryWindow = body.deliveryWindow || "Any time";
  if (!windows.includes(deliveryWindow))
    throw problem(400, "Choose a valid delivery window.");
  const instructions =
    typeof body.deliveryInstructions === "string"
      ? body.deliveryInstructions.trim().slice(0, 500)
      : "";
  const surcharge = {
    Normal: 1,
    High: rules.highMultiplier,
    Urgent: rules.urgentMultiplier,
  }[priority];
  const charge = Math.round(
    (rules.baseCharge + weight * rules.perKg + distance * rules.perKm) *
      serviceMultipliers[body.service] *
      surcharge,
  );
  const hours = deliveryHours(distance, body.service, rules.handlingHours);
  const eta = new Date(Date.now() + hours * 3600000).toISOString();
  return {
    sender,
    recipient,
    origin: body.origin,
    destination: body.destination,
    originAddress,
    destinationAddress,
    weight,
    distance,
    dimensions,
    category: body.category,
    service: body.service,
    priority,
    deliveryWindow,
    instructions,
    charge,
    eta,
  };
}
function optionalId(value) {
  if (value === null || value === undefined || value === "") return null;
  if (!Number.isSafeInteger(Number(value)) || Number(value) <= 0)
    throw problem(400, "Invalid assignment ID.");
  return Number(value);
}

router.get(
  "/tracking/:id",
  route(async (request, response) => {
    const id = request.params.id.trim().toUpperCase();
    const row = await get(`${shipmentQuery} WHERE s.id = ?`, [id]);
    if (!row) throw problem(404, "No shipment found for this tracking ID.");
    response.json({ shipment: shipmentRecord(row, await shipmentHistory(id)) });
  }),
);

router.use(requireAuth);

router.get(
  "/workspace",
  route(async (request, response) => {
    const account = request.account;
    const scope = shipmentScope(account);
    const rows = await all(
      `${shipmentQuery} WHERE ${scope.sql} ORDER BY s.created_at DESC, s.id DESC`,
      scope.params,
    );
    const events = await all(
      `SELECT e.* FROM shipment_events e JOIN shipments s ON s.id = e.shipment_id LEFT JOIN warehouses w ON w.id = s.warehouse_id WHERE ${scope.sql} ORDER BY e.occurred_at, e.id`,
      scope.params,
    );
    const history = new Map();
    for (const event of events) {
      if (!history.has(event.shipment_id)) history.set(event.shipment_id, []);
      history.get(event.shipment_id).push(eventRecord(event));
    }
    const shipments = rows.map((row) =>
      shipmentRecord(row, history.get(row.id) || [], account),
    );
    const allWarehouses = ["admin", "warehouse_manager"].includes(account.role)
      ? await warehouseOptions()
      : [];
    const warehouses =
      account.role === "warehouse_manager"
        ? allWarehouses.filter((item) => item.managerId === account.id)
        : allWarehouses;
    const agents = account.role === "admin" ? await agentOptions() : [];
    const managers =
      account.role === "admin"
        ? await all(`SELECT u.id, u.full_name AS name, 'Warehouse manager' AS role, COALESCE(w.city, 'Unassigned') AS location,
    CASE WHEN u.is_active = 1 THEN 'Available' ELSE 'Inactive' END AS status FROM users u LEFT JOIN warehouses w ON w.manager_id = u.id WHERE u.role = 'warehouse_manager'`)
        : [];
    const team = [
      ...managers,
      ...agents.map((agent) => ({
        id: agent.id,
        name: agent.name,
        role: "Delivery agent",
        location: agent.city,
        status:
          !agent.active || !agent.available
            ? "Unavailable"
            : agent.workload
              ? "On route"
              : "Available",
      })),
    ];
    const supportRequests = await all(
      `SELECT r.id, r.shipment_id AS shipmentId, r.request_type AS type, r.description, r.status, r.created_at AS createdAt, r.return_shipment_id AS returnShipmentId, u.full_name AS requester FROM support_requests r JOIN users u ON u.id = r.user_id WHERE ${account.role === "admin" ? "1=1" : "r.user_id = ?"} ORDER BY r.id DESC`,
      account.role === "admin" ? [] : [account.id],
    );
    const notifications = events.slice(-200).reverse().map(eventRecord);
    const routeAgents =
      account.role === "admin"
        ? agents
        : account.role === "delivery_agent"
          ? (await agentOptions()).filter((agent) => agent.id === account.id)
          : [];
    const routes = planRoutes(shipments, routeAgents);
    response.json({
      shipments,
      warehouses,
      agents,
      team,
      supportRequests,
      notifications,
      routes,
      users: account.role === "admin" ? await listUsers() : [],
      fleet:
        account.role === "admin"
          ? await listFleet()
          : account.role === "delivery_agent"
            ? (await listFleet()).filter((v) => v.agentId === account.id)
            : [],
      preferences:
        account.role === "customer" ? await getPreferences(account.id) : null,
      rules: ["admin", "customer"].includes(account.role)
        ? await getRules()
        : null,
    });
  }),
);

router.post(
  "/shipments",
  allowRoles("customer"),
  route(async (request, response) => {
    const id = `LF-${randomBytes(8).toString("hex").toUpperCase()}`;
    const row = await write(async () => {
      const details = bookingDetails(request.body || {}, await getRules());
      await run(
        `INSERT INTO shipments(id, customer_id, sender, recipient, origin, destination, origin_address, destination_address, weight, distance, dimensions, category, service, charge, eta, priority, delivery_window, delivery_instructions)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [
          id,
          request.account.id,
          details.sender,
          details.recipient,
          details.origin,
          details.destination,
          details.originAddress,
          details.destinationAddress,
          details.weight,
          details.distance,
          details.dimensions,
          details.category,
          details.service,
          details.charge,
          details.eta,
          details.priority,
          details.deliveryWindow,
          details.instructions,
        ],
      );
      return requireShipment(request.account, id);
    });
    response.status(201).json({
      shipment: shipmentRecord(row, await shipmentHistory(id), request.account),
    });
  }),
);

router.get(
  "/shipments/:id/invoice",
  allowRoles("customer", "admin"),
  route(async (request, response) => {
    const shipment = await requireShipment(request.account, request.params.id);
    response.json({
      invoice: {
        number: `INV-${shipment.id}`,
        trackingId: shipment.id,
        shipmentNumber: `SHP-${shipment.id.slice(3)}`,
        priority: shipment.priority,
        date: formatDate(shipment.created_at),
        sender: shipment.sender,
        recipient: shipment.recipient,
        origin: shipment.origin,
        destination: shipment.destination,
        service: shipment.service,
        status: shipment.status,
        weight: shipment.weight,
        distance: shipment.distance,
        charge: shipment.charge,
        currency: "INR",
      },
    });
  }),
);

router.get(
  "/shipments/:id/allocation",
  allowRoles("admin"),
  route(async (request, response) => {
    const shipment = await requireShipment(request.account, request.params.id);
    if (terminalStatuses.includes(shipment.status))
      throw problem(409, "This shipment is closed.");
    const warehouses = await warehouseOptions();
    const agents = await agentOptions();
    response.json({
      warehouseId: preDispatch.includes(shipment.status)
        ? chooseWarehouse(warehouses, shipment)?.id || null
        : shipment.warehouse_id,
      agentId: chooseAgent(agents, shipment)?.id || null,
    });
  }),
);

router.patch(
  "/shipments/:id/assignment",
  allowRoles("admin"),
  route(async (request, response) => {
    const { warehouseId, agentId } = request.body || {};
    const row = await write(async () => {
      const shipment = await requireShipment(
        request.account,
        request.params.id,
      );
      if (terminalStatuses.includes(shipment.status))
        throw problem(409, "This shipment is closed.");
      const warehouse = optionalId(warehouseId);
      const agent = optionalId(agentId);
      if (
        !preDispatch.includes(shipment.status) &&
        warehouse !== shipment.warehouse_id
      )
        throw problem(409, "The warehouse cannot be changed after dispatch.");
      if (!warehouse && shipment.status !== "Booked")
        throw problem(409, "A processed shipment requires a warehouse.");
      if (!agent && !preDispatch.includes(shipment.status))
        throw problem(409, "A dispatched shipment requires a delivery agent.");
      if (warehouse && preDispatch.includes(shipment.status))
        requireWarehouse(await warehouseOptions(), warehouse, shipment);
      if (agent) requireAgent(await agentOptions(), agent, shipment);
      await run(
        "UPDATE shipments SET warehouse_id = ?, agent_id = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?",
        [warehouse, agent, shipment.id],
      );
      return requireShipment(request.account, shipment.id);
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
  "/shipments/:id/status",
  route(async (request, response) => {
    const { status, proof, remarks } = request.body || {};
    const row = await write(async () => {
      const shipment = await requireShipment(
        request.account,
        request.params.id,
      );
      if (!allowedStatuses(request.account, shipment).includes(status))
        throw problem(
          409,
          `You cannot change ${shipment.status} to ${status || "that status"}.`,
        );
      let warehouse = shipment.warehouse_id;
      let agent = shipment.agent_id;
      let deliveryProof = shipment.proof;
      let deliveryRemarks = shipment.remarks;
      if (status === "Processing" || status === "Ready for dispatch") {
        const warehouses = await warehouseOptions();
        warehouse = warehouse
          ? requireWarehouse(warehouses, warehouse, shipment)
          : chooseWarehouse(warehouses, shipment)?.id;
        if (!warehouse)
          throw problem(409, "No suitable warehouse has available capacity.");
      }
      if (status === "In transit") {
        const agents = await agentOptions();
        const assigned = agents.find(
          (item) =>
            item.id === agent &&
            item.active &&
            item.available &&
            item.vehicleStatus !== "Maintenance" &&
            (!item.vehiclePayload || item.vehiclePayload >= shipment.weight),
        );
        agent = assigned
          ? requireAgent(agents, agent, shipment)
          : chooseAgent(agents, shipment)?.id;
        if (!agent)
          throw problem(409, "No delivery agent is currently available.");
      }
      if (status === "Delivered") {
        deliveryProof = requiredText(proof, "proof of delivery", 200);
        deliveryRemarks =
          typeof remarks === "string" ? remarks.trim().slice(0, 1000) : null;
      }
      if (status === "Failed")
        deliveryRemarks = requiredText(
          remarks,
          "reason for delivery failure",
          1000,
        );
      if (status === "Ready for dispatch" && shipment.status === "Failed") {
        agent = null;
        deliveryProof = null;
        deliveryRemarks = null;
      }
      const result = await run(
        `UPDATE shipments SET status = ?, warehouse_id = ?, agent_id = ?, proof = ?, remarks = ?, picked_up_at = CASE WHEN ? = 'Ready for dispatch' AND status = 'Failed' THEN NULL ELSE picked_up_at END, updated_at = CURRENT_TIMESTAMP WHERE id = ? AND status = ?`,
        [
          status,
          warehouse,
          agent,
          deliveryProof,
          deliveryRemarks,
          status,
          shipment.id,
          shipment.status,
        ],
      );
      if (!result.changes)
        throw problem(409, "Shipment changed. Refresh and try again.");
      return requireShipment(request.account, shipment.id);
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
  "/support",
  allowRoles("admin", "customer", "delivery_agent"),
  route(async (request, response) => {
    const { shipmentId, type, description } = request.body || {};
    const id = requiredText(shipmentId, "tracking ID", 40);
    if (
      ![
        "Shipment issue",
        "Return request",
        "Delivery failure",
        "Other",
      ].includes(type)
    )
      throw problem(400, "Choose a request type.");
    const issue = requiredText(description, "issue description", 2000);
    const result = await write(async () => {
      const shipment = await requireShipment(request.account, id);
      if (type === "Return request") {
        if (shipment.status !== "Delivered" || shipment.return_of_id)
          throw problem(
            409,
            "A return can be requested after an original shipment is delivered.",
          );
        if (
          (await get("SELECT id FROM shipments WHERE return_of_id = ?", [
            shipment.id,
          ])) ||
          (await get(
            "SELECT id FROM support_requests WHERE shipment_id = ? AND request_type = 'Return request' AND status = 'Open'",
            [shipment.id],
          ))
        )
          throw problem(
            409,
            "A return is already being processed for this shipment.",
          );
      }
      return run(
        "INSERT INTO support_requests(user_id, shipment_id, request_type, description) VALUES (?, ?, ?, ?)",
        [request.account.id, shipment.id, type, issue],
      );
    });
    response
      .status(201)
      .json({ id: result.id, message: "Support request submitted." });
  }),
);

router.patch(
  "/support/:id",
  allowRoles("admin"),
  route(async (request, response) => {
    if (request.body?.status !== "Resolved")
      throw problem(400, "Choose a valid support status.");
    const result = await write(() =>
      run(
        "UPDATE support_requests SET status = 'Resolved' WHERE id = ? AND status = 'Open'",
        [request.params.id],
      ),
    );
    if (!result.changes) throw problem(404, "Support request not found.");
    response.json({ message: "Support request resolved." });
  }),
);

export {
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
};
export default router;
