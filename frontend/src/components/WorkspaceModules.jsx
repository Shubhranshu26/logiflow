import { useState } from "react";
import {
  ArrowRight,
  CheckCircle2,
  MapPin,
  Route,
  Truck,
  Warehouse,
} from "lucide-react";
import { currency } from "../workflow.js";
import { logisticsApi } from "../api.js";
import {
  ExportButton,
  PreviewNote,
  RouteMap,
  ShipmentTable,
  StatusPill,
} from "./ShipmentViews.jsx";

export function WarehouseView({ warehouses }) {
  if (!warehouses.length)
    return (
      <section className="glass-panel module-card empty-state">
        <Warehouse size={32} />
        <h2>No warehouse assigned</h2>
      </section>
    );
  return (
    <div className="warehouse-grid">
      {warehouses.map((warehouse) => (
        <article
          className="glass-panel module-card warehouse-card"
          key={warehouse.name}
        >
          <div className="panel-title">
            <span className="round-icon">
              <Warehouse size={25} />
            </span>
            <StatusPill status={warehouse.status} />
          </div>
          <h2>{warehouse.name}</h2>
          <p>
            <MapPin size={15} /> {warehouse.location}
          </p>
          <div className="capacity-label">
            <span>Storage utilisation</span>
            <strong>
              {Math.round((warehouse.occupied / warehouse.capacity) * 100)}%
            </strong>
          </div>
          <div className="capacity-bar">
            <span
              style={{
                width: `${(warehouse.occupied / warehouse.capacity) * 100}%`,
              }}
            />
          </div>
          <div className="detail-grid">
            <div>
              <small>Occupied</small>
              <strong>{warehouse.occupied}</strong>
            </div>
            <div>
              <small>Capacity</small>
              <strong>{warehouse.capacity}</strong>
            </div>
          </div>
        </article>
      ))}
    </div>
  );
}

export function RouteView({ shipments, plans = [], onSelect }) {
  const [agentId, setAgentId] = useState(plans[0]?.agentId || "");
  const [id, setId] = useState("");
  const plan =
    plans.find((item) => String(item.agentId) === String(agentId)) || plans[0];
  const selectedStop =
    plan?.stops.find((stop) => stop.shipmentId === id) || plan?.stops[0];
  const selected = shipments.find(
    (shipment) => shipment.id === selectedStop?.shipmentId,
  );
  if (!selected || !plan)
    return (
      <section className="glass-panel module-card empty-state">
        <Route size={34} />
        <h2>No active routes</h2>
        <p>Assigned shipments will appear here when ready for dispatch.</p>
      </section>
    );
  return (
    <div className="tracking-grid">
      <section className="glass-panel module-card">
        <div className="panel-title">
          <div>
            <h2>Delivery sequence</h2>
            <p>Priority-based, nearest-destination planning.</p>
          </div>
          <span className="round-icon">
            <Route size={22} />
          </span>
        </div>
        <label>
          Delivery agent
          <select
            value={plan.agentId}
            onChange={(event) => {
              setAgentId(event.target.value);
              setId("");
            }}
          >
            {plans.map((item) => (
              <option key={item.agentId} value={item.agentId}>
                {item.agentName}
              </option>
            ))}
          </select>
        </label>
        <div className="detail-grid">
          <div>
            <small>Starting city</small>
            <strong>{plan.startCity}</strong>
          </div>
          <div>
            <small>Estimated route distance</small>
            <strong>{plan.totalDistanceKm} km</strong>
          </div>
          <div>
            <small>Planned stops</small>
            <strong>{plan.stops.length}</strong>
          </div>
          <div>
            <small>Approximate duration</small>
            <strong>
              {Math.round((plan.estimatedMinutes / 60) * 10) / 10} hr
            </strong>
          </div>
        </div>
        <div className="route-stops">
          {plan.stops.map((stop, index) => {
            const shipment = shipments.find(
              (item) => item.id === stop.shipmentId,
            );
            return (
              <button
                key={stop.shipmentId}
                className={`route-stop ${selected.id === stop.shipmentId ? "selected" : ""}`}
                onClick={() => setId(stop.shipmentId)}
              >
                <span>{index + 1}</span>
                <div>
                  <strong>{stop.destination}</strong>
                  <small>
                    {stop.shipmentId} · {shipment.service} · {stop.distanceKm}{" "}
                    km
                  </small>
                </div>
                <StatusPill status={shipment.status} />
              </button>
            );
          })}
        </div>
      </section>
      <section className="glass-panel module-card">
        <div className="panel-title">
          <div>
            <h2>
              {selectedStop.fromCity} → {selectedStop.destination}
            </h2>
            <p>Estimated delivery leg · {selectedStop.distanceKm} km</p>
          </div>
          <Truck size={25} />
        </div>
        <RouteMap
          shipment={{
            ...selected,
            id: `${selected.id}-${selectedStop.fromCity}`,
            origin: selectedStop.fromCity,
          }}
        />
        <div className="route-info">
          <div>
            <small>Shipment arrival estimate</small>
            <strong>{selected.eta}</strong>
          </div>
          <button
            className="button secondary-button"
            onClick={() => onSelect(selected.id)}
          >
            Track <ArrowRight size={16} />
          </button>
        </div>
        <PreviewNote>
          Approximate city-to-city distances · simulated route
        </PreviewNote>
      </section>
    </div>
  );
}

export function InvoiceView({ shipments }) {
  const [busy, setBusy] = useState("");
  const [error, setError] = useState("");
  async function download(id) {
    setBusy(id);
    setError("");
    try {
      const { invoice } = await logisticsApi.invoice(id);
      const lines = [
        "LOGIFLOW · SHIPMENT INVOICE / BOOKING RECEIPT",
        `Reference: ${invoice.number}`,
        `Tracking ID: ${invoice.trackingId}`,
        `Shipment reference: ${invoice.shipmentNumber || invoice.trackingId}`,
        `Priority: ${invoice.priority || "Normal"}`,
        `Booked: ${invoice.date}`,
        `Sender: ${invoice.sender}`,
        `Recipient: ${invoice.recipient}`,
        `Route: ${invoice.origin} to ${invoice.destination}`,
        `Service: ${invoice.service}`,
        `Weight: ${invoice.weight} kg`,
        `Estimated distance: ${invoice.distance} km`,
        `Status: ${invoice.status}`,
        `Shipping charge: ${currency(invoice.charge)}`,
        "This statement records the shipping charge. Payment confirmation is not included.",
      ];
      const url = URL.createObjectURL(
        new Blob([lines.join("\n")], { type: "text/plain;charset=utf-8" }),
      );
      const link = document.createElement("a");
      link.href = url;
      link.download = `${invoice.number}.txt`;
      link.click();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
    } catch (requestError) {
      setError(requestError.message);
    } finally {
      setBusy("");
    }
  }
  return (
    <section className="glass-panel module-card">
      <div className="panel-title">
        <div>
          <h2>Shipment charges</h2>
          <p>Download charge statements for your saved shipments.</p>
        </div>
        <ExportButton shipments={shipments} />
      </div>
      {error && (
        <p className="form-error" role="alert">
          {error}
        </p>
      )}
      <div className="table-scroll">
        <table className="data-table">
          <thead>
            <tr>
              <th>Tracking ID</th>
              <th>Recipient</th>
              <th>Service</th>
              <th>Shipping charge</th>
              <th>Statement</th>
            </tr>
          </thead>
          <tbody>
            {shipments.map((item) => (
              <tr key={item.id}>
                <td>
                  <strong>{item.id}</strong>
                </td>
                <td>{item.recipient}</td>
                <td>{item.service}</td>
                <td>{currency(item.charge)}</td>
                <td>
                  <button
                    className="button secondary-button"
                    disabled={Boolean(busy)}
                    onClick={() => download(item.id)}
                  >
                    {busy === item.id ? "Downloading…" : "Download"}
                  </button>
                </td>
              </tr>
            ))}
            {!shipments.length && (
              <tr>
                <td className="empty-table" colSpan={5}>
                  No shipment charges yet.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </section>
  );
}

export function SupportView({
  requests,
  shipments,
  onSubmit,
  onResolve,
  onApproveReturn,
  onSelect,
  saving,
}) {
  const [submitted, setSubmitted] = useState(false);
  async function submit(event) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const result = await onSubmit(Object.fromEntries(form));
    if (result) setSubmitted(true);
  }
  return (
    <div className="inventory-view">
      <section className="glass-panel module-card support-card">
        <div className="panel-title">
          <div>
            <h2>How can we help?</h2>
            <p>Submit a complaint, delivery issue or return request.</p>
          </div>
        </div>
        {submitted ? (
          <div className="empty-state">
            <CheckCircle2 size={40} />
            <h3>Request submitted</h3>
            <p>
              Your request has been saved and is visible to the logistics team.
            </p>
            <button
              className="button secondary-button"
              onClick={() => setSubmitted(false)}
            >
              New request
            </button>
          </div>
        ) : (
          <form className="support-form" onSubmit={submit}>
            <div className="form-grid">
              <label>
                Request type
                <select name="type">
                  <option>Shipment issue</option>
                  <option>Return request</option>
                  <option>Delivery failure</option>
                  <option>Other</option>
                </select>
              </label>
              <label>
                Tracking ID
                <select name="shipmentId" required defaultValue="">
                  <option value="" disabled>
                    Select a shipment
                  </option>
                  {shipments.map((item) => (
                    <option key={item.id} value={item.id}>
                      {item.id} · {item.destination}
                    </option>
                  ))}
                </select>
              </label>
            </div>
            <label>
              Describe the issue
              <textarea
                name="description"
                rows={5}
                placeholder="Tell us about your shipment or return request…"
                maxLength={2000}
                required
              />
            </label>
            <button
              className="button dark-button"
              disabled={saving || !shipments.length}
            >
              {saving ? "Submitting…" : "Submit request"}
              <ArrowRight size={18} />
            </button>
            {!shipments.length && (
              <p className="muted">
                Book or receive a shipment before opening a request.
              </p>
            )}
          </form>
        )}
      </section>
      <section className="glass-panel module-card">
        <div className="panel-title">
          <div>
            <h2>Support requests</h2>
            <p>Track request progress.</p>
          </div>
        </div>
        <div className="table-scroll">
          <table className="data-table">
            <thead>
              <tr>
                <th>Request</th>
                <th>Shipment</th>
                <th>Type</th>
                <th>Status</th>
                {onResolve && <th>Action</th>}
              </tr>
            </thead>
            <tbody>
              {requests.map((item) => (
                <tr key={item.id}>
                  <td>
                    <strong>#{item.id}</strong>
                    <small>
                      {item.requester} · {item.description}
                    </small>
                  </td>
                  <td>
                    {item.shipmentId}
                    {item.returnShipmentId && (
                      <small>
                        <button
                          type="button"
                          className="text-button"
                          onClick={() => onSelect(item.returnShipmentId)}
                        >
                          Return: {item.returnShipmentId}
                        </button>
                      </small>
                    )}
                  </td>
                  <td>{item.type}</td>
                  <td>
                    <StatusPill status={item.status} />
                  </td>
                  {onResolve && (
                    <td>
                      {item.status === "Open" && (
                        <div className="table-actions">
                          {item.type === "Return request" &&
                            onApproveReturn && (
                              <button
                                className="button dark-button"
                                disabled={saving}
                                onClick={() => {
                                  if (
                                    window.confirm(
                                      "Approve the return and create a reverse shipment?",
                                    )
                                  )
                                    onApproveReturn(item.id);
                                }}
                              >
                                Approve return
                              </button>
                            )}
                          <button
                            className="button secondary-button"
                            disabled={saving}
                            onClick={() => {
                              if (
                                item.type !== "Return request" ||
                                window.confirm("Decline this return request?")
                              )
                                onResolve(item.id);
                            }}
                          >
                            {item.type === "Return request"
                              ? "Decline"
                              : "Resolve"}
                          </button>
                        </div>
                      )}
                    </td>
                  )}
                </tr>
              ))}
              {!requests.length && (
                <tr>
                  <td className="empty-table" colSpan={onResolve ? 5 : 4}>
                    No support requests yet.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}

export function ShipmentModule({ title, shipments, onSelect }) {
  return (
    <section className="glass-panel module-card">
      <div className="panel-title">
        <div>
          <h2>{title}</h2>
          <p>Search, filter and select a shipment to view its journey.</p>
        </div>
        <ExportButton shipments={shipments} />
      </div>
      <ShipmentTable shipments={shipments} onSelect={onSelect} />
    </section>
  );
}
