import { useState } from "react";
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { currency, priorities, services } from "../workflow.js";
import { ExportButton } from "./ShipmentViews.jsx";

function shipmentDuration(item) {
  if (item.status !== "Delivered") return null;
  const booked = item.history.find((event) => event.status === "Booked");
  const delivered = item.history.findLast(
    (event) => event.status === "Delivered",
  );
  return booked && delivered
    ? Math.max(
        0,
        (new Date(delivered.occurredAt) - new Date(booked.occurredAt)) /
          3600000,
      )
    : null;
}
export default function AnalyticsView({ shipments, warehouses, agents }) {
  const [service, setService] = useState("All");
  const [priority, setPriority] = useState("All");
  const [start, setStart] = useState("");
  const [end, setEnd] = useState("");
  const filtered = shipments.filter(
    (s) =>
      (service === "All" || s.service === service) &&
      (priority === "All" || s.priority === priority) &&
      (!start || s.createdAt.slice(0, 10) >= start) &&
      (!end || s.createdAt.slice(0, 10) <= end),
  );
  const count = (...values) =>
    filtered.filter((s) => values.includes(s.status)).length;
  const delivered = count("Delivered");
  const failed = count("Failed");
  const durations = filtered
    .map(shipmentDuration)
    .filter((duration) => duration !== null);
  const totals = [
    ["Total shipments", filtered.length],
    ["Pending", count("Booked", "Processing", "Ready for dispatch")],
    ["In transit", count("In transit", "Out for delivery")],
    ["Delivered", delivered],
    ["Cancelled", count("Cancelled")],
    ["Delayed", count("Delayed")],
    ["Failed", failed],
    [
      "Success rate",
      delivered + failed
        ? `${Math.round((delivered / (delivered + failed)) * 100)}%`
        : "—",
    ],
    [
      "Avg. delivery",
      durations.length
        ? `${(durations.reduce((sum, h) => sum + h, 0) / durations.length).toFixed(1)} hr`
        : "—",
    ],
    [
      "Quoted charges",
      currency(
        filtered
          .filter((s) => s.status !== "Cancelled")
          .reduce((sum, s) => sum + s.charge, 0),
      ),
    ],
  ];
  const daily = new Map();
  for (const shipment of filtered) {
    const day = shipment.createdAt.slice(0, 10);
    daily.set(day, (daily.get(day) || 0) + 1);
  }
  const trend = [...daily]
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([day, volume]) => ({ day, volume }));
  const mix = services.map((name) => ({
    name,
    total: filtered.filter((s) => s.service === name).length,
  }));
  const priorityMix = priorities.map((name) => ({
    name,
    total: filtered.filter((s) => s.priority === name).length,
  }));
  return (
    <div className="inventory-view">
      <section className="glass-panel module-card">
        <div className="panel-title">
          <div>
            <h2>Logistics analytics</h2>
            <p>
              Filter reports by booking date, delivery service and priority.
            </p>
          </div>
          <ExportButton shipments={filtered} />
        </div>
        <div className="analytics-filters">
          <label>
            From
            <input
              type="date"
              value={start}
              onChange={(e) => setStart(e.target.value)}
            />
          </label>
          <label>
            To
            <input
              type="date"
              value={end}
              min={start || undefined}
              onChange={(e) => setEnd(e.target.value)}
            />
          </label>
          <label>
            Service
            <select
              value={service}
              onChange={(e) => setService(e.target.value)}
            >
              {["All", ...services].map((s) => (
                <option key={s}>{s}</option>
              ))}
            </select>
          </label>
          <label>
            Priority
            <select
              value={priority}
              onChange={(e) => setPriority(e.target.value)}
            >
              {["All", ...priorities].map((s) => (
                <option key={s}>{s}</option>
              ))}
            </select>
          </label>
        </div>
        <div className="report-metrics analytics-metrics">
          {totals.map(([label, value]) => (
            <div key={label}>
              <small>{label}</small>
              <strong>{value}</strong>
            </div>
          ))}
        </div>
      </section>
      <div className="analytics-grid">
        <section className="glass-panel module-card">
          <div className="panel-title">
            <div>
              <h2>Shipment volume</h2>
              <p>Bookings by date</p>
            </div>
          </div>
          {trend.length ? (
            <div className="analytics-chart">
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={trend}>
                  <CartesianGrid stroke="#e0e8e0" strokeDasharray="3 3" />
                  <XAxis dataKey="day" tick={{ fontSize: 11 }} />
                  <YAxis allowDecimals={false} />
                  <Tooltip />
                  <Area
                    type="monotone"
                    dataKey="volume"
                    stroke="#288a68"
                    fill="#bcdfcb"
                    strokeWidth={2}
                  />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          ) : (
            <p className="empty-state">No bookings for these filters.</p>
          )}
        </section>
        <section className="glass-panel module-card">
          <div className="panel-title">
            <div>
              <h2>Service distribution</h2>
              <p>Booking mix</p>
            </div>
          </div>
          <div className="analytics-chart">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={mix}>
                <CartesianGrid stroke="#e0e8e0" strokeDasharray="3 3" />
                <XAxis dataKey="name" />
                <YAxis allowDecimals={false} />
                <Tooltip />
                <Bar dataKey="total" fill="#6c9cbd" radius={[7, 7, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </section>
        <section className="glass-panel module-card">
          <div className="panel-title">
            <div>
              <h2>Shipment priority</h2>
              <p>Operational mix</p>
            </div>
          </div>
          <div className="analytics-chart">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={priorityMix}>
                <CartesianGrid stroke="#e0e8e0" strokeDasharray="3 3" />
                <XAxis dataKey="name" />
                <YAxis allowDecimals={false} />
                <Tooltip />
                <Bar dataKey="total" fill="#d6aa62" radius={[7, 7, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </section>
        <section className="glass-panel module-card">
          <div className="panel-title">
            <div>
              <h2>Warehouse utilisation</h2>
              <p>Current storage occupancy</p>
            </div>
          </div>
          {warehouses.map((w) => (
            <div className="metric-progress" key={w.id}>
              <span>{w.name}</span>
              <strong>{Math.round((w.occupied / w.capacity) * 100)}%</strong>
              <progress max={w.capacity} value={w.occupied} />
            </div>
          ))}
        </section>
      </div>
      <section className="glass-panel module-card">
        <h2>Delivery agent performance</h2>
        <div className="table-scroll">
          <table className="data-table">
            <thead>
              <tr>
                <th>Agent</th>
                <th>Active workload</th>
                <th>Delivered (filtered)</th>
                <th>Failed (filtered)</th>
                <th>Capacity</th>
              </tr>
            </thead>
            <tbody>
              {agents.map((a) => (
                <tr key={a.id}>
                  <td>
                    <strong>{a.name}</strong>
                  </td>
                  <td>{a.workload}</td>
                  <td>
                    {
                      filtered.filter(
                        (s) => s.agentId === a.id && s.status === "Delivered",
                      ).length
                    }
                  </td>
                  <td>
                    {
                      filtered.filter(
                        (s) => s.agentId === a.id && s.status === "Failed",
                      ).length
                    }
                  </td>
                  <td>{a.capacity}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
