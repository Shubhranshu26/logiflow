import { useState } from "react";
import {
  ArrowRight,
  Bell,
  Check,
  Plus,
  Search,
  Truck,
  Warehouse,
  ScanLine,
  Settings2,
  Users,
  X,
} from "lucide-react";
import { cities, deliveryWindows, services } from "../workflow.js";
import { PreviewNote, StatusPill } from "./ShipmentViews.jsx";
import { ShipmentModule, WarehouseView } from "./WorkspaceModules.jsx";

const options = (values) => values.map((value) => ({ value, label: value }));
const roleNames = {
  admin: "Administrator",
  customer: "Customer",
  warehouse_manager: "Warehouse manager",
  delivery_agent: "Delivery agent",
};
const bool = (value) => Boolean(Number(value) || value === true);

function InputField({ field, form, update }) {
  const value = form[field.name];
  if (field.type === "checkbox")
    return (
      <label className="check-field">
        <input
          type="checkbox"
          checked={Boolean(value)}
          onChange={(event) => update(field.name, event.target.checked)}
        />
        {field.label}
      </label>
    );
  return (
    <label>
      {field.label}
      {field.options ? (
        <select
          value={value ?? ""}
          disabled={field.disabled}
          required={field.required}
          onChange={(event) => update(field.name, event.target.value)}
        >
          {field.options.map((option) => (
            <option key={option.value} value={option.value}>
              {option.label}
            </option>
          ))}
        </select>
      ) : field.type === "textarea" ? (
        <textarea
          value={value ?? ""}
          rows={3}
          maxLength={field.maxLength || 500}
          onChange={(event) => update(field.name, event.target.value)}
        />
      ) : (
        <input
          value={value ?? ""}
          type={field.type || "text"}
          required={field.required !== false}
          min={field.min}
          max={field.max}
          step={field.step}
          minLength={field.minLength}
          maxLength={field.maxLength}
          disabled={field.disabled}
          onChange={(event) => update(field.name, event.target.value)}
          placeholder={field.placeholder}
        />
      )}
    </label>
  );
}

function ManagementTable({
  title,
  description,
  addLabel,
  items,
  columns,
  defaults,
  fields,
  toForm,
  onSave,
  saving,
  readOnly = false,
  canEdit = () => true,
  filter,
}) {
  const [search, setSearch] = useState("");
  const [form, setForm] = useState(null);
  const [editId, setEditId] = useState(null);
  const shown = items.filter(
    (item) =>
      (!filter || filter(item)) &&
      Object.values(item)
        .join(" ")
        .toLowerCase()
        .includes(search.toLowerCase()),
  );
  function open(item) {
    setEditId(item?.id || null);
    setForm(item ? toForm(item) : { ...defaults });
  }
  function update(name, value) {
    setForm((previous) => ({ ...previous, [name]: value }));
  }
  async function submit(event) {
    event.preventDefault();
    const result = await onSave(editId, form);
    if (result) setForm(null);
  }
  return (
    <div className="inventory-view">
      {form && (
        <section className="glass-panel module-card editor-card">
          <div className="panel-title">
            <div>
              <h2>{editId ? "Edit record" : addLabel}</h2>
              <p>Changes are saved to the operations database.</p>
            </div>
            <button
              className="icon-button"
              aria-label="Close editor"
              onClick={() => setForm(null)}
            >
              <X size={20} />
            </button>
          </div>
          <form className="support-form" onSubmit={submit}>
            <div className="form-grid">
              {fields(form, Boolean(editId)).map((field) => (
                <InputField
                  key={field.name}
                  field={field}
                  form={form}
                  update={update}
                />
              ))}
            </div>
            <div className="editor-actions">
              <button className="button dark-button" disabled={saving}>
                {saving ? "Saving…" : "Save changes"}
                <Check size={18} />
              </button>
              <button
                type="button"
                className="button secondary-button"
                onClick={() => setForm(null)}
              >
                Cancel
              </button>
            </div>
          </form>
        </section>
      )}
      <section className="glass-panel module-card">
        <div className="panel-title">
          <div>
            <h2>{title}</h2>
            <p>{description}</p>
          </div>
          {!readOnly && !form && (
            <button className="button dark-button" onClick={() => open()}>
              <Plus size={18} />
              {addLabel}
            </button>
          )}
        </div>
        <div className="table-controls">
          <label className="search-field">
            <Search size={17} />
            <input
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              placeholder="Search records…"
              aria-label={`Search ${title}`}
            />
          </label>
          <span className="muted">{shown.length} records</span>
        </div>
        <div className="table-scroll">
          <table className="data-table">
            <thead>
              <tr>
                {columns.map((column) => (
                  <th key={column.name}>{column.label}</th>
                ))}
                {!readOnly && <th>Action</th>}
              </tr>
            </thead>
            <tbody>
              {shown.map((item) => (
                <tr key={item.id}>
                  {columns.map((column) => (
                    <td key={column.name}>
                      {column.render
                        ? column.render(item)
                        : (item[column.name] ?? "—")}
                    </td>
                  ))}
                  {!readOnly && (
                    <td>
                      {canEdit(item) ? (
                        <button
                          className="button secondary-button"
                          onClick={() => open(item)}
                        >
                          Edit
                        </button>
                      ) : (
                        "—"
                      )}
                    </td>
                  )}
                </tr>
              ))}
              {!shown.length && (
                <tr>
                  <td
                    className="empty-table"
                    colSpan={columns.length + (readOnly ? 0 : 1)}
                  >
                    No matching records.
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

export function UserManagement({ users, onSave, saving }) {
  const [role, setRole] = useState("all");
  return (
    <div className="inventory-view">
      <div className="management-stats">
        {[
          ["Customers", "customer"],
          ["Warehouse staff", "warehouse_manager"],
          ["Delivery agents", "delivery_agent"],
        ].map(([label, id]) => (
          <button
            type="button"
            key={id}
            className={`glass-panel management-stat ${role === id ? "selected" : ""}`}
            onClick={() => setRole(role === id ? "all" : id)}
          >
            <Users size={21} />
            <div>
              <small>{label}</small>
              <strong>{users.filter((user) => user.role === id).length}</strong>
            </div>
          </button>
        ))}
      </div>
      <ManagementTable
        title="People & agents"
        description="Manage customer and staff access, availability and capacity."
        addLabel="Add account"
        items={users}
        filter={(user) => role === "all" || user.role === role}
        columns={[
          {
            name: "name",
            label: "Account",
            render: (u) => (
              <>
                <strong>{u.name}</strong>
                <small>{u.email}</small>
              </>
            ),
          },
          { name: "role", label: "Role", render: (u) => roleNames[u.role] },
          {
            name: "location",
            label: "Assignment",
            render: (u) => u.warehouse || u.city || "—",
          },
          { name: "capacity", label: "Parcel capacity" },
          {
            name: "active",
            label: "Status",
            render: (u) => (
              <StatusPill
                status={
                  !u.active
                    ? "Inactive"
                    : u.role === "delivery_agent" && !u.available
                      ? "Unavailable"
                      : "Available"
                }
              />
            ),
          },
        ]}
        defaults={{
          name: "",
          email: "",
          password: "",
          role: "delivery_agent",
          city: "Mumbai",
          capacity: 12,
          available: true,
          active: true,
        }}
        toForm={(u) => ({
          ...u,
          active: bool(u.active),
          available: bool(u.available),
        })}
        fields={(form, editing) => [
          { name: "name", label: "Full name", maxLength: 100 },
          { name: "email", label: "Email", type: "email", disabled: editing },
          {
            name: "role",
            label: "Role",
            disabled: editing,
            options: Object.entries(roleNames)
              .filter(([value]) => value !== "admin")
              .map(([value, label]) => ({ value, label })),
          },
          ...(!editing
            ? [
                {
                  name: "password",
                  label: "Initial password",
                  type: "password",
                  minLength: 8,
                },
              ]
            : []),
          ...(form.role === "delivery_agent"
            ? [
                {
                  name: "city",
                  label: "Starting city",
                  options: options(cities),
                },
                {
                  name: "capacity",
                  label: "Parcel capacity",
                  type: "number",
                  min: 1,
                  max: 1000,
                },
                {
                  name: "available",
                  label: "Available for allocation",
                  type: "checkbox",
                },
              ]
            : []),
          ...(editing
            ? [{ name: "active", label: "Account active", type: "checkbox" }]
            : []),
        ]}
        onSave={onSave}
        saving={saving}
        canEdit={(u) => u.role !== "admin"}
      />
    </div>
  );
}
export function WarehouseManagement({ warehouses, users, onSave, saving }) {
  return (
    <div className="inventory-view">
      <WarehouseView warehouses={warehouses} />
      <ManagementTable
        title="Warehouse configuration"
        description="Maintain locations, store capacity and manager assignment."
        addLabel="Add warehouse"
        items={warehouses}
        columns={[
          { name: "name", label: "Warehouse" },
          { name: "location", label: "Location" },
          {
            name: "capacity",
            label: "Storage",
            render: (w) => `${w.occupied} / ${w.capacity}`,
          },
          {
            name: "managerId",
            label: "Manager",
            render: (w) =>
              users.find((u) => u.id === w.managerId)?.name || "Unassigned",
          },
          {
            name: "status",
            label: "Status",
            render: (w) => <StatusPill status={w.status} />,
          },
        ]}
        defaults={{
          name: "",
          city: "Mumbai",
          location: "",
          capacity: 100,
          managerId: "",
          active: true,
        }}
        toForm={(w) => ({
          ...w,
          managerId: w.managerId || "",
          active: bool(w.active),
        })}
        fields={() => [
          { name: "name", label: "Warehouse name" },
          { name: "city", label: "City", options: options(cities) },
          { name: "location", label: "Address" },
          {
            name: "capacity",
            label: "Parcel capacity",
            type: "number",
            min: 1,
            max: 100000,
          },
          {
            name: "managerId",
            label: "Warehouse manager",
            options: [
              { value: "", label: "Unassigned" },
              ...users
                .filter((u) => u.role === "warehouse_manager" && u.active)
                .map((u) => ({ value: u.id, label: u.name })),
            ],
          },
          { name: "active", label: "Operational", type: "checkbox" },
        ]}
        onSave={onSave}
        saving={saving}
      />
    </div>
  );
}
export function FleetManagement({ fleet, agents, onSave, saving, readOnly }) {
  return (
    <div className="inventory-view">
      <div className="management-stats">
        {[
          ["Fleet vehicles", fleet.length],
          ["Assigned vehicles", fleet.filter((v) => v.agentId).length],
          [
            "Maintenance",
            fleet.filter((v) => v.status === "Maintenance").length,
          ],
        ].map(([label, value]) => (
          <div key={label} className="glass-panel management-stat">
            <Truck size={22} />
            <div>
              <small>{label}</small>
              <strong>{value}</strong>
            </div>
          </div>
        ))}
      </div>
      <ManagementTable
        title={readOnly ? "Assigned vehicle" : "Fleet management"}
        description="Vehicle registration, city, payload and delivery agent assignment."
        addLabel="Add vehicle"
        items={fleet}
        columns={[
          {
            name: "registration",
            label: "Registration",
            render: (v) => (
              <>
                <strong>{v.registration}</strong>
                <small>{v.type}</small>
              </>
            ),
          },
          { name: "city", label: "City" },
          {
            name: "payload",
            label: "Payload",
            render: (v) => `${v.payload} kg`,
          },
          {
            name: "agentName",
            label: "Delivery agent",
            render: (v) => v.agentName || "Unassigned",
          },
          {
            name: "status",
            label: "Status",
            render: (v) => <StatusPill status={v.status} />,
          },
        ]}
        defaults={{
          registration: "",
          type: "Van",
          payload: 500,
          city: "Mumbai",
          status: "Available",
          agentId: "",
        }}
        toForm={(v) => ({ ...v, agentId: v.agentId || "" })}
        fields={() => [
          { name: "registration", label: "Registration number", maxLength: 25 },
          {
            name: "type",
            label: "Vehicle type",
            options: options(["Motorcycle", "Van", "Truck"]),
          },
          {
            name: "payload",
            label: "Payload (kg)",
            type: "number",
            min: 1,
            max: 50000,
          },
          { name: "city", label: "City", options: options(cities) },
          {
            name: "status",
            label: "Vehicle status",
            options: options(["Available", "In service", "Maintenance"]),
          },
          {
            name: "agentId",
            label: "Assigned agent",
            options: [
              { value: "", label: "Unassigned" },
              ...agents
                .filter((a) => a.active)
                .map((a) => ({ value: a.id, label: a.name })),
            ],
          },
        ]}
        onSave={onSave}
        saving={saving}
        readOnly={readOnly}
      />
    </div>
  );
}

function SavedSettings({
  title,
  description,
  defaults,
  fields,
  onSave,
  saving,
  children,
}) {
  const [form, setForm] = useState({ ...defaults });
  const [saved, setSaved] = useState(false);
  async function submit(event) {
    event.preventDefault();
    setSaved(Boolean(await onSave(form)));
  }
  return (
    <section className="glass-panel module-card settings-card">
      <div className="panel-title">
        <div>
          <h2>{title}</h2>
          <p>{description}</p>
        </div>
        <span className="round-icon">
          <Settings2 size={22} />
        </span>
      </div>
      <form className="support-form" onSubmit={submit}>
        <div className="form-grid">
          {fields.map((field) => (
            <InputField
              key={field.name}
              field={field}
              form={form}
              update={(name, value) => {
                setSaved(false);
                setForm((previous) => ({ ...previous, [name]: value }));
              }}
            />
          ))}
        </div>
        {children}
        <div className="editor-actions">
          <button className="button dark-button" disabled={saving}>
            {saving ? "Saving…" : "Save settings"}
            <Check size={18} />
          </button>
          {saved && <span className="status-pill status-success">Saved</span>}
        </div>
      </form>
    </section>
  );
}
export function DeliveryPreferences({ preferences, onSave, saving }) {
  return (
    <SavedSettings
      title="Delivery preferences"
      description="Set defaults for your next shipment booking."
      defaults={preferences}
      fields={[
        {
          name: "service",
          label: "Preferred delivery service",
          options: options(services),
        },
        {
          name: "deliveryWindow",
          label: "Preferred delivery window",
          options: options(deliveryWindows),
        },
        {
          name: "instructions",
          label: "Delivery instructions",
          type: "textarea",
          maxLength: 500,
        },
      ]}
      onSave={onSave}
      saving={saving}
    />
  );
}
export function DeliveryRules({ rules, onSave, saving }) {
  return (
    <SavedSettings
      title="Pricing and delivery rules"
      description="Set the rates and priority multipliers for new bookings."
      defaults={rules}
      fields={[
        {
          name: "baseCharge",
          label: "Base charge (₹)",
          type: "number",
          min: 0,
          max: 10000,
          step: 0.01,
        },
        {
          name: "perKg",
          label: "Rate per kg (₹)",
          type: "number",
          min: 0,
          max: 10000,
          step: 0.01,
        },
        {
          name: "perKm",
          label: "Rate per km (₹)",
          type: "number",
          min: 0,
          max: 1000,
          step: 0.01,
        },
        {
          name: "highMultiplier",
          label: "High priority multiplier",
          type: "number",
          min: 1,
          max: 10,
          step: 0.01,
        },
        {
          name: "urgentMultiplier",
          label: "Urgent priority multiplier",
          type: "number",
          min: 1,
          max: 10,
          step: 0.01,
        },
        {
          name: "handlingHours",
          label: "Estimated handling hours",
          type: "number",
          min: 0,
          max: 72,
          step: 0.1,
        },
      ]}
      onSave={onSave}
      saving={saving}
    >
      <PreviewNote>
        Saved shipment charges remain recorded at booking.
      </PreviewNote>
    </SavedSettings>
  );
}
export function NotificationCenter({ notifications, onSelect }) {
  const [query, setQuery] = useState("");
  const results = notifications.filter((event) =>
    `${event.shipmentId} ${event.status}`
      .toLowerCase()
      .includes(query.toLowerCase()),
  );
  return (
    <section className="glass-panel module-card">
      <div className="panel-title">
        <div>
          <h2>Shipment updates</h2>
          <p>Booking, allocation, dispatch and delivery notifications.</p>
        </div>
        <span className="round-icon">
          <Bell size={22} />
        </span>
      </div>
      <label className="search-field">
        <Search size={18} />
        <input
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Search notifications…"
          aria-label="Search notifications"
        />
      </label>
      <div className="notification-center">
        {results.map((event) => (
          <article key={event.id}>
            <span className="round-icon">
              <Bell size={18} />
            </span>
            <div>
              <strong>{event.status}</strong>
              <small>
                {event.shipmentId} ·{" "}
                {new Date(event.occurredAt).toLocaleString()}
              </small>
            </div>
            <button
              className="button secondary-button"
              onClick={() => onSelect(event.shipmentId)}
            >
              Track
              <ArrowRight size={16} />
            </button>
          </article>
        ))}
        {!results.length && (
          <p className="empty-state">No matching shipment updates.</p>
        )}
      </div>
    </section>
  );
}
export function ReceivingDesk({ shipments, onSelect, onOperation, saving }) {
  const [query, setQuery] = useState("");
  const [id, setId] = useState("");
  const [searched, setSearched] = useState(false);
  const selected = shipments.find((s) => s.id === id);
  function scan(event) {
    event.preventDefault();
    setSearched(true);
    const found = shipments.find((s) =>
      [s.id, s.shipmentNumber].includes(query.trim().toUpperCase()),
    );
    setId(found?.id || "");
  }
  return (
    <div className="inventory-view">
      <section className="glass-panel module-card">
        <div className="panel-title">
          <div>
            <h2>Receiving & packaging station</h2>
            <p>Enter a tracking ID to simulate a parcel barcode scan.</p>
          </div>
          <span className="round-icon">
            <ScanLine size={25} />
          </span>
        </div>
        <form className="track-search glass-panel" onSubmit={scan}>
          <label className="search-field">
            <ScanLine size={20} />
            <input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Enter tracking or shipment ID"
              aria-label="Scan barcode"
              required
            />
          </label>
          <button className="button dark-button">
            Scan parcel
            <ArrowRight size={17} />
          </button>
        </form>
        {selected ? (
          <div className="scan-result">
            <div>
              <strong>{selected.id}</strong>
              <p>
                {selected.origin} → {selected.destination}
              </p>
            </div>
            <StatusPill status={selected.status} />
            {selected.allowedOperations.includes("receive") && (
              <button
                className="button dark-button"
                disabled={saving}
                onClick={() => onOperation(selected.id, "receive")}
              >
                Receive & verify
              </button>
            )}
            {selected.allowedOperations.includes("pack") && (
              <button
                className="button dark-button"
                disabled={saving}
                onClick={() => onOperation(selected.id, "pack")}
              >
                Confirm packaging
              </button>
            )}
            <button
              className="button secondary-button"
              onClick={() => onSelect(selected.id)}
            >
              Open shipment
              <ArrowRight size={16} />
            </button>
          </div>
        ) : (
          searched && (
            <p className="form-error">
              Shipment not found in assigned warehouse.
            </p>
          )
        )}
      </section>
      <ShipmentModule
        title="Incoming parcels"
        shipments={shipments.filter((s) =>
          ["Booked", "Processing"].includes(s.status),
        )}
        onSelect={onSelect}
      />
    </div>
  );
}
