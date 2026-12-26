import { useState } from "react";
import {
  ArrowDownToLine,
  ArrowRight,
  ArrowUpRight,
  Check,
  ChevronDown,
  Circle,
  Clock3,
  MapPin,
  Package,
  Search,
  Truck,
} from "lucide-react";
import {
  MapContainer,
  Marker,
  Polyline,
  Popup,
  TileLayer,
} from "react-leaflet";
import L from "leaflet";
import "leaflet/dist/leaflet.css";
import { currency, priorities, stages, statusClass } from "../workflow.js";

const cities = {
  Mumbai: [19.076, 72.8777],
  Delhi: [28.6139, 77.209],
  Pune: [18.5204, 73.8567],
  Bengaluru: [12.9716, 77.5946],
  Chennai: [13.0827, 80.2707],
  Jaipur: [26.9124, 75.7873],
};
const mapIcon = L.divIcon({
  className: "route-pin",
  html: "<span></span>",
  iconSize: [20, 20],
  iconAnchor: [10, 10],
});

export function StatusPill({ status }) {
  return (
    <span className={`status-pill status-${statusClass(status)}`}>
      <span />
      {status}
    </span>
  );
}

export function PreviewNote({ children }) {
  return (
    <div className="preview-note">
      <Circle size={10} fill="currentColor" /> {children || "Database records"}
    </div>
  );
}

export function ShipmentTable({ shipments, onSelect, compact = false }) {
  const [query, setQuery] = useState("");
  const [status, setStatus] = useState("All statuses");
  const [ascending, setAscending] = useState(null);
  const shown = shipments
    .filter(
      (item) =>
        (status === "All statuses" || item.status === status) &&
        [
          item.id,
          item.shipmentNumber,
          item.recipient,
          item.origin,
          item.destination,
        ]
          .join(" ")
          .toLowerCase()
          .includes(query.toLowerCase()),
    )
    .sort((a, b) =>
      ascending === null
        ? 0
        : ascending
          ? a.id.localeCompare(b.id)
          : b.id.localeCompare(a.id),
    );
  const rows = compact ? shown.slice(0, 5) : shown;
  return (
    <>
      {!compact && (
        <div className="table-controls">
          <label className="search-field">
            <Search size={17} />
            <input
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder="Search shipments…"
              aria-label="Search shipments"
            />
          </label>
          <label className="select-field">
            <select
              aria-label="Filter by shipment status"
              value={status}
              onChange={(event) => setStatus(event.target.value)}
            >
              {[
                "All statuses",
                ...new Set(shipments.map((item) => item.status)),
              ].map((value) => (
                <option key={value}>{value}</option>
              ))}
            </select>
            <ChevronDown size={16} />
          </label>
        </div>
      )}
      <div className="table-scroll">
        <table className="data-table">
          <thead>
            <tr>
              <th>
                <button
                  className="table-sort"
                  onClick={() => setAscending(!ascending)}
                >
                  Tracking ID{" "}
                  <ChevronDown
                    size={13}
                    className={ascending ? "" : "rotate"}
                  />
                </button>
              </th>
              <th>Destination</th>
              <th>Service</th>
              <th>Status</th>
              {!compact && <th>Charge</th>}
              <th>
                <span className="sr-only">Details</span>
              </th>
            </tr>
          </thead>
          <tbody>
            {rows.map((item) => (
              <tr key={item.id}>
                <td>
                  <div className="shipment-id">
                    <span>
                      <Package size={17} />
                    </span>
                    <div>
                      <strong>{item.id}</strong>
                      <small>{item.recipient}</small>
                    </div>
                  </div>
                </td>
                <td>
                  <strong>{item.destination}</strong>
                  <small>
                    {item.origin} → {item.destination}
                  </small>
                </td>
                <td>
                  {item.service}
                  <small>{item.priority || "Normal"} priority</small>
                </td>
                <td>
                  <StatusPill status={item.status} />
                </td>
                {!compact && <td>{currency(item.charge)}</td>}
                <td>
                  <button
                    className="row-button"
                    aria-label={`View ${item.id}`}
                    onClick={() => onSelect(item.id)}
                  >
                    <ArrowUpRight size={17} />
                  </button>
                </td>
              </tr>
            ))}
            {!rows.length && (
              <tr>
                <td colSpan={compact ? 5 : 6} className="empty-table">
                  No matching shipments.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </>
  );
}

export function RouteMap({ shipment }) {
  const from = cities[shipment.origin];
  const to = cities[shipment.destination];
  if (!from || !to)
    return (
      <div className="map-empty">
        <MapPin size={30} />
        <p>Route coordinates are unavailable.</p>
      </div>
    );
  const midpoint = [(from[0] + to[0]) / 2 + 0.6, (from[1] + to[1]) / 2 - 0.3];
  return (
    <div className="route-map-wrapper">
      <MapContainer
        key={shipment.id}
        bounds={L.latLngBounds([from, to])}
        boundsOptions={{ padding: [30, 30], maxZoom: 9 }}
        scrollWheelZoom={false}
        className="route-map"
      >
        <TileLayer
          attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
          url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
        />
        <Polyline
          positions={[from, midpoint, to]}
          pathOptions={{ color: "#22765d", weight: 5, dashArray: "10 10" }}
        />
        <Marker position={from} icon={mapIcon}>
          <Popup>{shipment.origin} · Pickup</Popup>
        </Marker>
        <Marker position={to} icon={mapIcon}>
          <Popup>{shipment.destination} · Destination</Popup>
        </Marker>
      </MapContainer>
      <span className="map-label">
        <MapPin size={13} /> Simulated route
      </span>
    </div>
  );
}

function AssignmentPanel({
  shipment,
  warehouses,
  agents,
  onAssign,
  onSuggest,
  saving,
}) {
  const [warehouse, setWarehouse] = useState(shipment.warehouseId || "");
  const [agent, setAgent] = useState(shipment.agentId || "");
  const [suggesting, setSuggesting] = useState(false);
  const [error, setError] = useState("");
  const beforeDispatch = [
    "Booked",
    "Processing",
    "Ready for dispatch",
  ].includes(shipment.status);
  async function suggest() {
    setSuggesting(true);
    setError("");
    try {
      const result = await onSuggest(shipment.id);
      setWarehouse(result.warehouseId || "");
      setAgent(result.agentId || "");
    } catch (requestError) {
      setError(requestError.message);
    } finally {
      setSuggesting(false);
    }
  }
  return (
    <section className="glass-panel module-card assignment-card">
      <div className="panel-title">
        <div>
          <h2>Shipment allocation</h2>
          <p>Assign the warehouse and delivery agent.</p>
        </div>
      </div>
      <div className="form-grid">
        <label>
          Warehouse
          <select
            value={warehouse}
            disabled={!beforeDispatch}
            onChange={(event) => setWarehouse(event.target.value)}
          >
            <option value="">Unassigned</option>
            {warehouses.map((item) => (
              <option
                key={item.id}
                value={item.id}
                disabled={
                  !item.active || !item.managerId || !item.managerActive
                }
              >
                {item.name} · {item.occupied}/{item.capacity}
              </option>
            ))}
          </select>
        </label>
        <label>
          Delivery agent
          <select
            value={agent}
            onChange={(event) => setAgent(event.target.value)}
          >
            <option value="">Unassigned</option>
            {agents.map((item) => (
              <option
                key={item.id}
                value={item.id}
                disabled={!item.active || !item.available}
              >
                {item.name} · {item.workload}/{item.capacity}
              </option>
            ))}
          </select>
        </label>
      </div>
      {error && (
        <p className="form-error" role="alert">
          {error}
        </p>
      )}
      <div className="assignment-actions">
        <button
          className="button secondary-button"
          type="button"
          disabled={saving || suggesting}
          onClick={suggest}
        >
          {suggesting ? "Finding allocation…" : "Suggest allocation"}
        </button>
        <button
          className="button dark-button"
          type="button"
          disabled={saving || suggesting}
          onClick={() =>
            onAssign(shipment.id, {
              warehouseId: warehouse || null,
              agentId: agent || null,
            })
          }
        >
          Save assignment <ArrowRight size={17} />
        </button>
      </div>
      <PreviewNote>
        Rule-based suggestion by location, capacity and workload
      </PreviewNote>
    </section>
  );
}

function EstimatedDelivery({ shipment }) {
  const prediction = shipment.prediction;
  const risk =
    prediction?.risk ||
    (["Delayed", "Failed"].includes(shipment.status) ? "High" : "Normal");
  const arrival = prediction?.predictedAt
    ? new Date(prediction.predictedAt).toLocaleString()
    : shipment.eta;
  return (
    <section className="glass-panel module-card">
      <div className="panel-title">
        <div>
          <h2>Delivery prediction</h2>
          <p>Rule-based arrival estimate and delay risk</p>
        </div>
        <span className="round-icon">
          <Clock3 size={22} />
        </span>
      </div>
      <div className="delivery-estimate">
        <span className="round-icon">
          <Clock3 size={24} />
        </span>
        <div>
          <small>Predicted arrival</small>
          <strong>{arrival}</strong>
        </div>
      </div>
      <div className="detail-grid">
        <div>
          <small>Delay risk</small>
          <strong>{risk}</strong>
        </div>
        <div>
          <small>Service priority</small>
          <strong>
            {shipment.service} · {shipment.priority || "Normal"}
          </strong>
        </div>
        {(prediction?.factors || []).map((factor) => (
          <div key={factor.name}>
            <small>{factor.name}</small>
            <strong>{factor.value}</strong>
          </div>
        ))}
      </div>
      <PreviewNote>Rule-based prediction · estimated timing</PreviewNote>
    </section>
  );
}

function PriorityControl({ shipment, onPriority, saving }) {
  const [priority, setPriority] = useState(shipment.priority || "Normal");
  return (
    <section className="glass-panel module-card">
      <div className="panel-title">
        <div>
          <h2>Delivery priority</h2>
          <p>Update the operational queue priority.</p>
        </div>
      </div>
      <label>
        Priority
        <select
          value={priority}
          onChange={(event) => setPriority(event.target.value)}
        >
          {priorities.map((value) => (
            <option key={value}>{value}</option>
          ))}
        </select>
      </label>
      <button
        className="button dark-button full-width"
        disabled={saving || priority === shipment.priority}
        onClick={() => onPriority(shipment.id, priority)}
        style={{ marginTop: 12 }}
      >
        Save priority <ArrowRight size={17} />
      </button>
      <PreviewNote>Originally booked shipping charge is retained.</PreviewNote>
    </section>
  );
}

function DeliveryConfirmation({ shipment, onStatusChange, saving }) {
  const [proof, setProof] = useState("");
  const [remarks, setRemarks] = useState("");
  const [error, setError] = useState("");
  return (
    <section className="glass-panel module-card">
      <div className="panel-title">
        <div>
          <h2>Delivery confirmation</h2>
          <p>Record the proof of delivery or failure reason.</p>
        </div>
      </div>
      <form
        className="support-form"
        onSubmit={(event) => {
          event.preventDefault();
          setError("");
          onStatusChange(shipment.id, "Delivered", { proof, remarks });
        }}
      >
        <label>
          Proof of delivery reference
          <input
            required
            maxLength={200}
            value={proof}
            onChange={(event) => setProof(event.target.value)}
            placeholder="Confirmation code or recipient signature reference"
          />
        </label>
        <label>
          Delivery remarks
          <textarea
            rows={3}
            maxLength={1000}
            value={remarks}
            onChange={(event) => setRemarks(event.target.value)}
            placeholder="Delivery notes or reason for failure"
          />
        </label>
        {error && (
          <p className="form-error" role="alert">
            {error}
          </p>
        )}
        <div className="assignment-actions">
          <button className="button dark-button" disabled={saving}>
            Confirm delivery <Check size={17} />
          </button>
          <button
            type="button"
            className="button secondary-button"
            disabled={saving}
            onClick={() => {
              if (!remarks.trim()) {
                setError("Enter the reason for delivery failure.");
                return;
              }
              setError("");
              onStatusChange(shipment.id, "Failed", { remarks });
            }}
          >
            Mark failed
          </button>
        </div>
      </form>
    </section>
  );
}

function ShipmentJourney({ shipment }) {
  const history = shipment.history || [];
  const index = stages.indexOf(shipment.status);
  const events = history.length
    ? history
    : [{ id: "current", status: shipment.status }];
  const future = index >= 0 ? stages.slice(index + 1) : [];
  return (
    <ol className="journey-list">
      {events.map((event, position) => (
        <li key={event.id} className="complete">
          <span className="journey-point">
            <Check size={15} />
          </span>
          <div>
            <strong>{event.status}</strong>
            <small>
              {event.occurredAt
                ? new Date(event.occurredAt).toLocaleString()
                : "Current status"}
              {position === events.length - 1 ? " · Latest update" : ""}
            </small>
          </div>
        </li>
      ))}
      {future.map((stage) => (
        <li key={stage}>
          <span className="journey-point">
            <Circle size={10} />
          </span>
          <div>
            <strong>{stage}</strong>
            <small>Awaiting update</small>
          </div>
        </li>
      ))}
    </ol>
  );
}

const actionLabels = {
  Processing: "Approve & process booking",
  "Ready for dispatch": "Mark ready for dispatch",
  "In transit": "Dispatch shipment",
  "Out for delivery": "Start delivery",
  Cancelled: "Cancel shipment",
  Delayed: "Mark delayed",
};

export function TrackingPanel({
  shipments,
  initialId = "",
  initialPublicShipment = null,
  onStatusChange,
  onAssign,
  warehouses = [],
  agents = [],
  onSuggest,
  onLookup,
  onOperation,
  onPriority,
  saving,
}) {
  const [query, setQuery] = useState(initialId || shipments[0]?.id || "");
  const [selectedId, setSelectedId] = useState(
    initialId || shipments[0]?.id || "",
  );
  const [publicShipment, setPublicShipment] = useState(initialPublicShipment);
  const [searched, setSearched] = useState(false);
  const [lookupBusy, setLookupBusy] = useState(false);
  const [lookupError, setLookupError] = useState("");
  const shipment = onLookup
    ? publicShipment
    : shipments.find((item) =>
        [item.id, item.shipmentNumber].some(
          (value) => value?.toUpperCase() === selectedId.toUpperCase(),
        ),
      );
  const actions = shipment?.allowedStatuses || [];
  const needsConfirmation =
    actions.includes("Delivered") && actions.includes("Failed");
  async function search(event) {
    event.preventDefault();
    setSearched(true);
    setSelectedId(query.trim());
    setLookupError("");
    if (!onLookup) return;
    setLookupBusy(true);
    setPublicShipment(null);
    try {
      const data = await onLookup(query.trim());
      setPublicShipment(data.shipment);
    } catch (error) {
      setLookupError(error.message);
    } finally {
      setLookupBusy(false);
    }
  }
  return (
    <div className="tracking-view">
      <form className="track-search glass-panel" onSubmit={search}>
        <label className="search-field">
          <Search size={19} />
          <input
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="Enter tracking ID"
            required
            aria-label="Tracking ID"
          />
        </label>
        <button className="button dark-button" disabled={lookupBusy}>
          {lookupBusy ? "Tracking…" : "Track shipment"}
          <ArrowRight size={18} />
        </button>
      </form>
      {!shipment && (
        <section className="glass-panel module-card empty-state">
          <Package size={35} />
          <h3>
            {lookupBusy
              ? "Looking up shipment…"
              : searched
                ? "Shipment not found"
                : "Enter a tracking ID"}
          </h3>
          <p>
            {lookupError ||
              (onLookup
                ? "Enter your tracking ID to see the shipment journey."
                : "Select a shipment from your workspace or search by ID.")}
          </p>
        </section>
      )}
      {shipment && (
        <div className="tracking-grid">
          <section className="glass-panel module-card journey-card">
            <div className="panel-title">
              <div>
                <span className="muted">Tracking ID</span>
                <h2 className="tracking-reference">{shipment.id}</h2>
                <small className="muted">{shipment.shipmentNumber}</small>
              </div>
              <StatusPill status={shipment.status} />
            </div>
            <div className="delivery-estimate">
              <span className="round-icon">
                <Clock3 size={24} />
              </span>
              <div>
                <small>Estimated arrival</small>
                <strong>{shipment.eta}</strong>
              </div>
            </div>
            <div className="metric-progress">
              <span>Shipment progress</span>
              <strong>
                {shipment.status === "Delivered"
                  ? "Complete"
                  : shipment.status === "Cancelled"
                    ? "Cancelled"
                    : shipment.status === "Failed"
                      ? "Exception"
                      : `${Math.round((Math.max(0, stages.indexOf(shipment.status === "Delayed" ? "In transit" : shipment.status)) / (stages.length - 1)) * 100)}%`}
              </strong>
              <progress
                max={stages.length - 1}
                value={Math.max(
                  0,
                  stages.indexOf(
                    shipment.status === "Delayed"
                      ? "In transit"
                      : shipment.status,
                  ),
                )}
              />
            </div>
            <h3>Shipment journey</h3>
            <ShipmentJourney shipment={shipment} />
            {onOperation &&
              (shipment.allowedOperations || []).map((operation) => (
                <button
                  key={operation}
                  className="button dark-button full-width"
                  style={{ marginTop: 8 }}
                  disabled={saving}
                  onClick={() => onOperation(shipment.id, operation)}
                >
                  {
                    {
                      receive: "Receive & verify parcel",
                      pack: "Confirm packaging",
                      pickup: "Confirm parcel pickup",
                    }[operation]
                  }
                  <ArrowRight size={17} />
                </button>
              ))}
            {onStatusChange &&
              actions
                .filter((status) => !["Delivered", "Failed"].includes(status))
                .map((status) => (
                  <button
                    key={status}
                    className={`button ${status === "Cancelled" ? "secondary-button" : "dark-button"} full-width`}
                    style={{ marginTop: 8 }}
                    disabled={saving}
                    onClick={() => {
                      if (
                        status !== "Cancelled" ||
                        window.confirm("Cancel this shipment?")
                      )
                        onStatusChange(shipment.id, status);
                    }}
                  >
                    {actionLabels[status] || `Mark ${status.toLowerCase()}`}
                    <ArrowRight size={17} />
                  </button>
                ))}
          </section>
          <section className="glass-panel module-card map-card">
            <div className="panel-title">
              <div>
                <h2>Shipment route</h2>
                <p>Estimated route between shipment cities</p>
              </div>
              <span className="round-icon">
                <Truck size={22} />
              </span>
            </div>
            <RouteMap shipment={shipment} />
            <div className="route-info">
              <div>
                <small>Origin</small>
                <strong>{shipment.origin}</strong>
              </div>
              <ArrowRight size={20} />
              <div>
                <small>Destination</small>
                <strong>{shipment.destination}</strong>
              </div>
            </div>
            <div className="detail-grid">
              <div>
                <small>Service</small>
                <strong>{shipment.service}</strong>
              </div>
              <div>
                <small>Warehouse</small>
                <strong>{shipment.warehouse}</strong>
              </div>
              {shipment.recipient && (
                <>
                  <div>
                    <small>Sender</small>
                    <strong>{shipment.sender}</strong>
                    <small>{shipment.originAddress}</small>
                  </div>
                  <div>
                    <small>Recipient</small>
                    <strong>{shipment.recipient}</strong>
                    <small>{shipment.destinationAddress}</small>
                  </div>
                  <div>
                    <small>Delivery agent</small>
                    <strong>{shipment.agent}</strong>
                  </div>
                  <div>
                    <small>Shipping charge</small>
                    <strong>{currency(shipment.charge)}</strong>
                  </div>
                  <div>
                    <small>Delivery window</small>
                    <strong>{shipment.deliveryWindow || "Any time"}</strong>
                    <small>{shipment.deliveryInstructions}</small>
                  </div>
                  {shipment.returnOf && (
                    <div>
                      <small>Return of shipment</small>
                      <strong>{shipment.returnOf}</strong>
                    </div>
                  )}
                  <div>
                    <small>Parcel</small>
                    <strong>
                      {shipment.weight} kg · {shipment.category}
                    </strong>
                    <small>{shipment.dimensions}</small>
                  </div>
                </>
              )}
            </div>
            <PreviewNote>Simulated route · no live GPS connection</PreviewNote>
          </section>
        </div>
      )}
      {shipment && (
        <div className="tracking-extras">
          {shipment.canAssign && onAssign && (
            <AssignmentPanel
              key={`${shipment.id}-${shipment.warehouseId}-${shipment.agentId}`}
              shipment={shipment}
              warehouses={warehouses}
              agents={agents}
              onAssign={onAssign}
              onSuggest={onSuggest}
              saving={saving}
            />
          )}
          {shipment.canAssign && onPriority && (
            <PriorityControl
              key={`${shipment.id}-${shipment.priority}`}
              shipment={shipment}
              onPriority={onPriority}
              saving={saving}
            />
          )}
          {needsConfirmation && onStatusChange && (
            <DeliveryConfirmation
              key={shipment.id}
              shipment={shipment}
              onStatusChange={onStatusChange}
              saving={saving}
            />
          )}
          {(shipment.proof || shipment.remarks) && (
            <section className="glass-panel module-card">
              <h2>Delivery record</h2>
              <div className="detail-grid">
                <div>
                  <small>Proof reference</small>
                  <strong>{shipment.proof || "Pending"}</strong>
                </div>
                <div>
                  <small>Remarks</small>
                  <strong>{shipment.remarks || "None"}</strong>
                </div>
              </div>
            </section>
          )}
          <EstimatedDelivery shipment={shipment} />
        </div>
      )}
    </div>
  );
}

export function downloadShipments(shipments) {
  const keys = [
    "id",
    "shipmentNumber",
    "createdAt",
    "recipient",
    "origin",
    "destination",
    "status",
    "service",
    "priority",
    "charge",
  ];
  const rows = [
    keys.join(","),
    ...shipments.map((shipment) =>
      keys
        .map((key) => `"${String(shipment[key]).replaceAll('"', '""')}"`)
        .join(","),
    ),
  ];
  const url = URL.createObjectURL(
    new Blob([rows.join("\n")], { type: "text/csv" }),
  );
  const link = document.createElement("a");
  link.href = url;
  link.download = "logiflow-shipments.csv";
  link.click();
  URL.revokeObjectURL(url);
}

export function ExportButton({ shipments }) {
  return (
    <button
      className="button secondary-button"
      onClick={() => downloadShipments(shipments)}
    >
      <ArrowDownToLine size={17} /> Export CSV
    </button>
  );
}
