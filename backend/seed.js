import bcrypt from "bcryptjs";
import { get, run, withTransaction } from "./database.js";

const demoUsers = [
  {
    fullName: "System Administrator",
    email: "admin@logiflow.test",
    password: "Admin@123",
    role: "admin",
  },
  {
    fullName: "Central Warehouse Manager",
    email: "warehouse@logiflow.test",
    password: "Warehouse@123",
    role: "warehouse_manager",
  },
  {
    fullName: "Delhi Warehouse Manager",
    email: "warehouse-delhi@logiflow.test",
    password: "Warehouse@123",
    role: "warehouse_manager",
  },
  {
    fullName: "Bengaluru Warehouse Manager",
    email: "warehouse-bengaluru@logiflow.test",
    password: "Warehouse@123",
    role: "warehouse_manager",
  },
  {
    fullName: "Alex Delivery Agent",
    email: "agent@logiflow.test",
    password: "Agent@123",
    role: "delivery_agent",
  },
  {
    fullName: "Maya Singh",
    email: "maya@logiflow.test",
    password: "Agent@123",
    role: "delivery_agent",
  },
  {
    fullName: "Demo Customer",
    email: "customer@logiflow.test",
    password: "Customer@123",
    role: "customer",
  },
];

export async function seedDemoUsers(passwords = {}) {
  for (const user of demoUsers) {
    const existing = await get("SELECT id FROM users WHERE email = ?", [
      user.email,
    ]);
    if (existing) continue;
    const passwordHash = await bcrypt.hash(
      passwords[user.role] || user.password,
      12,
    );
    await run(
      "INSERT OR IGNORE INTO users (full_name, email, password_hash, role) VALUES (?, ?, ?, ?)",
      [user.fullName, user.email, passwordHash, user.role],
    );
    console.log(`Created demo ${user.role}: ${user.email}`);
  }
}

export async function seedOperations() {
  const manager = await get(
    "SELECT id FROM users WHERE email = ? AND role = 'warehouse_manager'",
    ["warehouse@logiflow.test"],
  );
  const delhiManager = await get(
    "SELECT id FROM users WHERE email = ? AND role = 'warehouse_manager'",
    ["warehouse-delhi@logiflow.test"],
  );
  const bengaluruManager = await get(
    "SELECT id FROM users WHERE email = ? AND role = 'warehouse_manager'",
    ["warehouse-bengaluru@logiflow.test"],
  );
  const alex = await get(
    "SELECT id FROM users WHERE email = ? AND role = 'delivery_agent'",
    ["agent@logiflow.test"],
  );
  const maya = await get(
    "SELECT id FROM users WHERE email = ? AND role = 'delivery_agent'",
    ["maya@logiflow.test"],
  );
  const customer = await get(
    "SELECT id FROM users WHERE email = ? AND role = 'customer'",
    ["customer@logiflow.test"],
  );

  for (const [name, city, location, capacity, managerId] of [
    [
      "Mumbai Central",
      "Mumbai",
      "Mumbai, Maharashtra",
      1200,
      manager?.id || null,
    ],
    ["Delhi North", "Delhi", "Delhi, NCR", 850, delhiManager?.id || null],
    [
      "Bengaluru South",
      "Bengaluru",
      "Bengaluru, Karnataka",
      1000,
      bengaluruManager?.id || null,
    ],
  ]) {
    await run(
      "INSERT OR IGNORE INTO warehouses(name, city, location, capacity, manager_id) VALUES (?, ?, ?, ?, ?)",
      [name, city, location, capacity, managerId],
    );
  }
  if (alex)
    await run(
      "INSERT OR IGNORE INTO delivery_agents(user_id, city, capacity) VALUES (?, 'Mumbai', 12)",
      [alex.id],
    );
  if (maya)
    await run(
      "INSERT OR IGNORE INTO delivery_agents(user_id, city, capacity) VALUES (?, 'Bengaluru', 12)",
      [maya.id],
    );
  for (const [registration, type, payload, city, agentId] of [
    ["MH-01-LF-1001", "Van", 500, "Mumbai", alex?.id],
    ["KA-01-LF-1002", "Truck", 1500, "Bengaluru", maya?.id],
    ["DL-01-LF-1003", "Van", 600, "Delhi", null],
  ]) {
    await run(
      "INSERT OR IGNORE INTO fleet_vehicles(registration, vehicle_type, payload_kg, city, agent_id) VALUES (?, ?, ?, ?, ?)",
      [registration, type, payload, city, agentId || null],
    );
  }
  if (!customer) return;

  const samples = [
    [
      "LF-20481",
      "Ananya Mehta",
      "Mumbai",
      "Delhi",
      "In transit",
      "Express",
      4.2,
      1400,
      "Mumbai Central",
      alex?.id,
      1,
    ],
    [
      "LF-20482",
      "Rohan Kapoor",
      "Pune",
      "Bengaluru",
      "Processing",
      "Standard",
      2.5,
      830,
      "Mumbai Central",
      null,
      4,
    ],
    [
      "LF-20483",
      "Isha Patel",
      "Delhi",
      "Jaipur",
      "Delivered",
      "Same-day",
      1.8,
      280,
      "Delhi North",
      alex?.id,
      0,
    ],
    [
      "LF-20484",
      "Arjun Sharma",
      "Bengaluru",
      "Chennai",
      "Ready for dispatch",
      "Express",
      8,
      350,
      "Bengaluru South",
      maya?.id,
      1,
    ],
    [
      "LF-20485",
      "Meera Joshi",
      "Mumbai",
      "Pune",
      "Out for delivery",
      "Same-day",
      1.2,
      150,
      "Mumbai Central",
      alex?.id,
      0,
    ],
    [
      "LF-20486",
      "Dev Verma",
      "Delhi",
      "Mumbai",
      "Booked",
      "Standard",
      3,
      1400,
      null,
      null,
      4,
    ],
    [
      "LF-20487",
      "Priya Rao",
      "Pune",
      "Mumbai",
      "Delayed",
      "Standard",
      5.5,
      150,
      "Mumbai Central",
      alex?.id,
      2,
    ],
    [
      "LF-20488",
      "Neha Jain",
      "Chennai",
      "Bengaluru",
      "Delivered",
      "Express",
      2,
      350,
      "Bengaluru South",
      maya?.id,
      0,
    ],
  ];
  const stages = [
    "Booked",
    "Processing",
    "Ready for dispatch",
    "In transit",
    "Out for delivery",
    "Delivered",
  ];
  for (const [
    id,
    recipient,
    origin,
    destination,
    status,
    service,
    weight,
    distance,
    warehouse,
    agentId,
    days,
  ] of samples) {
    const storage = await get("SELECT id FROM warehouses WHERE name = ?", [
      warehouse,
    ]);
    const eta = new Date(Date.now() + days * 86400000).toISOString();
    const sampleIndex = Number(id.slice(-2)) - 81;
    const stage = status === "Delayed" ? 4 : stages.indexOf(status);
    const createdAt = new Date(
      Date.now() - (sampleIndex * 24 + stage * 4 + 1) * 3600000,
    )
      .toISOString()
      .slice(0, 19)
      .replace("T", " ");
    const currentAt = new Date(
      Date.parse(`${createdAt.replace(" ", "T")}Z`) + stage * 4 * 3600000,
    )
      .toISOString()
      .slice(0, 19)
      .replace("T", " ");
    const multiplier = { Standard: 1, Express: 1.5, "Same-day": 2 }[service];
    const charge = Math.round((65 + weight * 35 + distance * 0.6) * multiplier);
    // A stable ID keeps seed records from overwriting any changes on later startups.
    await withTransaction(async () => {
      const inserted = await run(
        `INSERT OR IGNORE INTO shipments(id, customer_id, sender, recipient, origin, destination, origin_address, destination_address, weight, distance, dimensions, category, service, charge, status, warehouse_id, agent_id, eta, created_at, updated_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, '20 × 20 × 20', 'General', ?, ?, ?, ?, ?, ?, ?, ?)`,
        [
          id,
          customer.id,
          "Demo Customer",
          recipient,
          origin,
          destination,
          `Demo pickup, ${origin}`,
          `Demo delivery, ${destination}`,
          weight,
          distance,
          service,
          charge,
          status,
          storage?.id || null,
          agentId || null,
          eta,
          createdAt,
          currentAt,
        ],
      );
      if (inserted.changes) {
        await run(
          "UPDATE shipment_events SET occurred_at = ? WHERE shipment_id = ? AND status = ?",
          [currentAt, id, status],
        );
        for (let index = 0; index < stage; index++) {
          await run(
            "INSERT INTO shipment_events(shipment_id, status, occurred_at) VALUES (?, ?, datetime(?, ?))",
            [id, stages[index], createdAt, `+${index * 4} hours`],
          );
        }
      }
    });
  }
}
