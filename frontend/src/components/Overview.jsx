import {
  ArrowRight,
  ArrowUpRight,
  Boxes,
  CheckCircle2,
  Clock3,
  Package,
  PackageOpen,
  Truck,
} from "lucide-react";
import { ShipmentTable } from "./ShipmentViews.jsx";

function statCards(shipments, role) {
  const count = (...statuses) =>
    shipments.filter((shipment) => statuses.includes(shipment.status)).length;
  if (role === "warehouse_manager")
    return [
      ["Incoming", count("Booked", "Processing"), PackageOpen, "mint"],
      ["Ready for dispatch", count("Ready for dispatch"), Boxes, "blue"],
      ["Dispatched", count("In transit", "Out for delivery"), Truck, "lilac"],
      ["Delayed", count("Delayed"), Clock3, "peach"],
    ];
  if (role === "delivery_agent")
    return [
      ["Assigned deliveries", shipments.length, Package, "mint"],
      ["On route", count("In transit", "Out for delivery"), Truck, "blue"],
      ["Delivered", count("Delivered"), CheckCircle2, "lilac"],
      ["Delayed", count("Delayed"), Clock3, "peach"],
    ];
  return [
    [
      role === "customer" ? "My shipments" : "Total shipments",
      shipments.length,
      Package,
      "mint",
    ],
    ["In transit", count("In transit", "Out for delivery"), Truck, "blue"],
    ["Delivered", count("Delivered"), CheckCircle2, "lilac"],
    [
      "Pending",
      count("Booked", "Processing", "Ready for dispatch"),
      Clock3,
      "peach",
    ],
  ];
}

function StatusChart({ shipments }) {
  const groups = [
    { label: "Delivered", color: "#34a284", statuses: ["Delivered"] },
    {
      label: "In transit",
      color: "#6f9fdf",
      statuses: ["In transit", "Out for delivery"],
    },
    {
      label: "Pending",
      color: "#e9ba63",
      statuses: ["Booked", "Processing", "Ready for dispatch"],
    },
    {
      label: "Exceptions",
      color: "#e69189",
      statuses: ["Delayed", "Cancelled", "Failed"],
    },
  ].map((group) => ({
    ...group,
    value: shipments.filter((item) => group.statuses.includes(item.status))
      .length,
  }));
  return (
    <section className="glass-panel overview-chart">
      <div className="panel-title">
        <h2>Shipment status</h2>
      </div>
      <div className="status-breakdown">
        {groups.map(({ label, color, value }) => (
          <div key={label}>
            <span>{label}</span>
            <strong>{value}</strong>
            <progress
              aria-label={label}
              style={{ accentColor: color }}
              value={value}
              max={shipments.length || 1}
            />
          </div>
        ))}
      </div>
    </section>
  );
}

export default function Overview({
  user,
  config,
  shipments,
  go,
  selectShipment,
}) {
  const stats = statCards(shipments, user.role);
  const delayed = shipments.filter((item) => item.status === "Delayed");
  return (
    <>
      <section className="desk-intro">
        <div>
          <h2>Hello, {user.fullName.split(" ")[0]}.</h2>
          <p>{config.description}</p>
        </div>
        <button className="site-action" onClick={() => go(config.primary)}>
          {config.primaryLabel} <ArrowUpRight size={18} />
        </button>
      </section>
      {delayed.length > 0 && (
        <button
          className="delay-alert"
          onClick={() => selectShipment(delayed[0].id)}
        >
          <Clock3 size={18} />{" "}
          <span>
            {delayed.length} delayed{" "}
            {delayed.length === 1 ? "shipment" : "shipments"}
          </span>
          <strong>Open {delayed[0].id} →</strong>
        </button>
      )}
      <div className="stats-grid">
        {stats.map(([label, value, Icon, color]) => (
          <article className="glass-panel stat-card" key={label}>
            <div>
              <span className={`stat-icon ${color}`}>
                <Icon size={22} strokeWidth={1.75} />
              </span>
            </div>
            <small>{label}</small>
            <strong>{value}</strong>
          </article>
        ))}
      </div>
      <div className="overview-grid">
        <section className="glass-panel recent-shipments">
          <div className="panel-title">
            <div>
              <h2>
                {user.role === "delivery_agent"
                  ? "Recent assignments"
                  : "Recent shipments"}
              </h2>
              <p>Your latest shipment records</p>
            </div>
            <button
              className="text-button"
              onClick={() =>
                go(
                  user.role === "delivery_agent"
                    ? "assignments"
                    : user.role === "warehouse_manager"
                      ? "incoming"
                      : "shipments",
                )
              }
            >
              View all <ArrowRight size={16} />
            </button>
          </div>
          <ShipmentTable
            shipments={shipments}
            onSelect={selectShipment}
            compact
          />
        </section>
        <StatusChart shipments={shipments} />
      </div>
    </>
  );
}
