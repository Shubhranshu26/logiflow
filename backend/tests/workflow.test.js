import test from "node:test";
import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { mkdir, mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const backend = path.resolve(
  path.dirname(fileURLToPath(import.meta.url)),
  "..",
);
const secret = "logiflow-integration-test-secret-12345";

async function startBackend(database, serverless = false) {
  const env = {
    ...process.env,
    PORT: "0",
    DATABASE_PATH: database,
    SESSION_SECRET: secret,
    ENABLE_DEMO_DATA: "true",
  };
  delete env.TURSO_DATABASE_URL;
  delete env.TURSO_AUTH_TOKEN;
  delete env.VERCEL;
  const args = ["server.js"];
  let cwd = backend;
  if (serverless) {
    env.VERCEL = "1";
    env.TURSO_DATABASE_URL = pathToFileURL(database).href;
    env.TURSO_AUTH_TOKEN = "local-test-token";
    env.ADMIN_PASSWORD = "ServerlessAdmin123";
    env.WAREHOUSE_DEMO_PASSWORD = "ServerlessWarehouse123";
    env.AGENT_DEMO_PASSWORD = "ServerlessAgent123";
    env.CUSTOMER_DEMO_PASSWORD = "ServerlessCustomer123";
    args.splice(
      0,
      1,
      "--input-type=module",
      "-e",
      `import {createServer} from 'node:http'; import handler from './api/logistics.js'; const server=createServer((req,res)=>{req.headers['x-forwarded-proto']='https';handler(req,res)});server.listen(0,()=>console.log('Server is running at http://localhost:'+server.address().port));`,
    );
    cwd = path.join(backend, "../frontend");
  }
  const child = spawn(process.execPath, args, {
    cwd,
    env,
    stdio: ["ignore", "pipe", "pipe"],
  });
  let logs = "";
  const base = await new Promise((resolve, reject) => {
    const timer = setTimeout(() => {
      child.kill();
      reject(new Error(`Test server timed out: ${logs}`));
    }, 20000);
    function receive(chunk) {
      logs += chunk;
      const match = logs.match(/Server is running at http:\/\/localhost:(\d+)/);
      if (match) {
        clearTimeout(timer);
        resolve(`http://localhost:${match[1]}`);
      }
    }
    child.stdout.on("data", receive);
    child.stderr.on("data", receive);
    child.once("exit", (code) => {
      clearTimeout(timer);
      reject(new Error(`Test server exited (${code}): ${logs}`));
    });
  });
  return {
    base,
    async stop() {
      if (child.exitCode === null && child.signalCode === null) {
        const done = new Promise((resolve) => child.once("exit", resolve));
        child.kill();
        await done;
      }
    },
  };
}

function api(base, prefix = "/api") {
  return async function request(
    method,
    endpoint,
    cookie,
    body,
    expected = 200,
  ) {
    const response = await fetch(`${base}${prefix}${endpoint}`, {
      method,
      headers: {
        "Content-Type": "application/json",
        ...(cookie ? { Cookie: cookie } : {}),
      },
      ...(body === undefined ? {} : { body: JSON.stringify(body) }),
    });
    const data = await response.json();
    assert.equal(
      response.status,
      expected,
      `${method} ${endpoint}: ${JSON.stringify(data)}`,
    );
    return { data, cookie: response.headers.get("set-cookie")?.split(";")[0] };
  };
}

const details = {
  sender: "Test Sender",
  recipient: "Test Recipient",
  origin: "Mumbai",
  destination: "Pune",
  originAddress: "Pickup test address",
  destinationAddress: "Destination test address",
  weight: 2,
  dimensions: "20 × 20 × 20",
  category: "General",
  service: "Standard",
};

async function login(request, email, password) {
  return (await request("POST", "/auth/login", null, { email, password }))
    .cookie;
}

test("all four roles complete booking, assignment, dispatch, delivery and return with persistent records", async () => {
  const dir = await mkdtemp(path.join(tmpdir(), "logiflow-test-"));
  const database = path.join(dir, "workflow.db");
  let server;
  try {
    server = await startBackend(database);
    let request = api(server.base);
    const admin = await login(request, "admin@logiflow.test", "Admin@123");
    const customer = (
      await request(
        "POST",
        "/auth/register",
        null,
        {
          fullName: "Test Customer",
          email: "customer@example.com",
          password: "CustomerTest123",
        },
        201,
      )
    ).cookie;
    const other = await login(
      request,
      "customer@logiflow.test",
      "Customer@123",
    );
    await request("GET", "/workspace", null, undefined, 401);
    const ws = (await request("GET", "/workspace", customer)).data;
    assert.equal(ws.shipments.length, 0);
    await request(
      "POST",
      "/operations/users",
      customer,
      { name: "Blocked" },
      403,
    );
    const manager = (
      await request(
        "POST",
        "/operations/users",
        admin,
        {
          name: "Test Manager",
          role: "warehouse_manager",
          email: "manager@example.com",
          password: "ManagerTest123",
        },
        201,
      )
    ).data.id;
    const agent = (
      await request(
        "POST",
        "/operations/users",
        admin,
        {
          name: "Test Agent",
          role: "delivery_agent",
          email: "agent@example.com",
          password: "AgentTest123",
          city: "Mumbai",
          capacity: 2,
          available: true,
        },
        201,
      )
    ).data.id;
    const warehouse = (
      await request(
        "POST",
        "/operations/warehouses",
        admin,
        {
          name: "Test Warehouse",
          city: "Mumbai",
          location: "Test site",
          capacity: 2,
          managerId: manager,
          active: true,
        },
        201,
      )
    ).data.id;
    const fleet = (
      await request(
        "POST",
        "/operations/fleet",
        admin,
        {
          registration: "TEST-123",
          type: "Van",
          payload: 500,
          city: "Mumbai",
          status: "Available",
          agentId: agent,
        },
        201,
      )
    ).data.id;
    const booking = (
      await request(
        "POST",
        "/shipments",
        customer,
        { ...details, priority: "Normal", charge: 1 },
        201,
      )
    ).data.shipment;
    const id = booking.id;
    assert.equal(booking.distance, 150);
    assert.equal(booking.charge, 225);
    assert.equal(booking.status, "Booked");
    assert.ok(
      id.startsWith("LF-") && booking.shipmentNumber.startsWith("SHP-"),
    );
    await request(
      "PATCH",
      `/shipments/${id}/status`,
      other,
      { status: "Cancelled" },
      404,
    );
    await request("PATCH", `/shipments/${id}/assignment`, admin, {
      warehouseId: warehouse,
      agentId: agent,
    });
    await request("PATCH", `/shipments/${id}/status`, admin, {
      status: "Processing",
    });
    const managerCookie = await login(
      request,
      "manager@example.com",
      "ManagerTest123",
    );
    await request(
      "PATCH",
      `/shipments/${id}/status`,
      managerCookie,
      { status: "Ready for dispatch" },
      409,
    );
    await request(
      "PATCH",
      `/operations/shipments/${id}/operation`,
      managerCookie,
      { operation: "receive" },
    );
    await request(
      "PATCH",
      `/operations/shipments/${id}/operation`,
      managerCookie,
      { operation: "pack" },
    );
    await request("PATCH", `/shipments/${id}/status`, managerCookie, {
      status: "Ready for dispatch",
    });
    await request("PATCH", `/shipments/${id}/status`, managerCookie, {
      status: "In transit",
    });
    const agentCookie = await login(
      request,
      "agent@example.com",
      "AgentTest123",
    );
    const agentWorkspace = (await request("GET", "/workspace", agentCookie))
      .data;
    assert.ok(agentWorkspace.fleet.some((vehicle) => vehicle.id === fleet));
    assert.ok(
      agentWorkspace.routes.some((route) =>
        route.stops.some((stop) => stop.shipmentId === id),
      ),
    );
    await request(
      "PATCH",
      `/shipments/${id}/status`,
      agentCookie,
      { status: "Out for delivery" },
      409,
    );
    await request(
      "PATCH",
      `/operations/shipments/${id}/operation`,
      agentCookie,
      { operation: "pickup" },
    );
    await request("PATCH", `/shipments/${id}/status`, agentCookie, {
      status: "Out for delivery",
    });
    await request(
      "PATCH",
      `/shipments/${id}/status`,
      agentCookie,
      { status: "Delivered" },
      400,
    );
    const delivered = (
      await request("PATCH", `/shipments/${id}/status`, agentCookie, {
        status: "Delivered",
        proof: "PROOF-TEST",
        remarks: "Completed",
      })
    ).data.shipment;
    assert.equal(delivered.proof, "PROOF-TEST");
    assert.equal(delivered.status, "Delivered");
    const tracking = (await request("GET", `/tracking/${id}`, null)).data
      .shipment;
    assert.ok(tracking.history.some((event) => event.status === "Picked up"));
    assert.ok(
      tracking.prediction.factors.length && tracking.prediction.predictedAt,
    );
    assert.equal(tracking.recipient, undefined);
    assert.equal(tracking.proof, undefined);
    const invoice = (await request("GET", `/shipments/${id}/invoice`, customer))
      .data.invoice;
    assert.equal(invoice.charge, 225);
    const support = (
      await request(
        "POST",
        "/support",
        customer,
        {
          shipmentId: id,
          type: "Return request",
          description: "Return request test",
        },
        201,
      )
    ).data;
    const returned = (
      await request(
        "POST",
        `/operations/support/${support.id}/return`,
        admin,
        {},
        201,
      )
    ).data.shipment;
    assert.equal(returned.returnOf, id);
    assert.equal(returned.origin, booking.destination);
    assert.equal(returned.destination, booking.origin);
    await request(
      "POST",
      `/operations/support/${support.id}/return`,
      admin,
      {},
      404,
    );
    await request("PATCH", "/operations/preferences", customer, {
      service: "Express",
      deliveryWindow: "Any time",
      instructions: "Reception desk",
    });
    const overview = (await request("GET", "/workspace", customer)).data;
    assert.ok(
      overview.notifications.some(
        (event) => event.shipmentId === id && event.status === "Delivered",
      ),
    );
    assert.equal(overview.preferences.service, "Express");
    assert.ok(
      overview.supportRequests.some(
        (item) => item.returnShipmentId === returned.id,
      ),
    );
    await server.stop();
    server = await startBackend(database);
    request = api(server.base);
    const persisted = (await request("GET", "/workspace", customer)).data;
    assert.ok(
      persisted.shipments.some(
        (item) => item.id === id && item.status === "Delivered",
      ),
    );
    assert.ok(
      persisted.shipments.some(
        (item) => item.id === returned.id && item.returnOf === id,
      ),
    );
    assert.equal(persisted.preferences.instructions, "Reception desk");
  } finally {
    await server?.stop();
    await rm(dir, { recursive: true, force: true });
  }
});

test("Vercel function forwards API paths and maintains authentication", async () => {
  const dir = await mkdtemp(path.join(tmpdir(), "logiflow-function-"));
  let server;
  try {
    server = await startBackend(path.join(dir, "serverless.db"), true);
    const request = api(server.base);
    const health = (await request("GET", "/health", null)).data;
    assert.equal(health.message, "Smart Logistics API is running");
    assert.equal(health.demoAccounts, false);
    const rewritten = await fetch(
      `${server.base}/api/logistics?__logiflow_path=health`,
    );
    assert.equal(rewritten.status, 200);
    const customer = await login(
      request,
      "customer@logiflow.test",
      "ServerlessCustomer123",
    );
    assert.equal(
      (await request("GET", "/auth/me", customer)).data.user.role,
      "customer",
    );
    const rewrittenLogin = await fetch(
      `${server.base}/api/logistics?__logiflow_path=auth%2Flogin`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          email: "customer@logiflow.test",
          password: "ServerlessCustomer123",
        }),
      },
    );
    assert.equal(rewrittenLogin.status, 200);
    assert.ok(rewrittenLogin.headers.get("set-cookie").includes("Secure"));
  } finally {
    await server?.stop();
    await rm(dir, { recursive: true, force: true });
  }
});
