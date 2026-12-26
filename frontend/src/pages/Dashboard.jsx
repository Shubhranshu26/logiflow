import { lazy, useCallback, useEffect, useRef, useState } from "react";
import { Link, NavLink, useNavigate, useParams } from "react-router-dom";
import {
  ArrowRight,
  ArrowUpRight,
  Bell,
  Boxes,
  CalendarDays,
  ChartNoAxesCombined,
  CheckCircle2,
  ChevronDown,
  Clock3,
  History,
  LayoutDashboard,
  LogOut,
  MapPin,
  Menu,
  MessageCircle,
  Package,
  PackageOpen,
  Plus,
  ReceiptText,
  RefreshCw,
  Route,
  ShieldCheck,
  Settings2,
  Truck,
  Users,
  Warehouse,
  X,
} from "lucide-react";
import { authApi, logisticsApi, operationsApi } from "../api.js";
import Brand from "../components/Brand.jsx";
import {
  PreviewNote,
  ShipmentTable,
  TrackingPanel,
} from "../components/ShipmentViews.jsx";
import {
  BookingForm,
  InvoiceView,
  RouteView,
  ShipmentModule,
  SupportView,
  WarehouseView,
} from "../components/WorkspaceModules.jsx";
import { roleConfig } from "../workflow.js";
import {
  UserManagement,
  WarehouseManagement,
  FleetManagement,
  DeliveryPreferences,
  DeliveryRules,
  NotificationCenter,
  ReceivingDesk,
} from "../components/OperationsViews.jsx";

const AnalyticsView = lazy(() => import("../components/AnalyticsView.jsx"));

const icons = {
  LayoutDashboard,
  Package,
  Warehouse,
  Users,
  MapPin,
  Route,
  ChartNoAxesCombined,
  MessageCircle,
  Plus,
  ReceiptText,
  PackageOpen,
  Boxes,
  Truck,
  History,
  Settings2,
  Bell,
};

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
  let start = 0;
  const segments = groups
    .filter((group) => group.value > 0)
    .map((group) => {
      const end = start + (group.value / Math.max(shipments.length, 1)) * 100;
      const segment = `${group.color} ${start}% ${end}%`;
      start = end;
      return segment;
    });
  const background = segments.length
    ? `conic-gradient(${segments.join(",")})`
    : "#e2e9e6";
  return (
    <section className="glass-panel overview-chart">
      <div className="panel-title">
        <div>
          <h2>Shipment status</h2>
          <p>Current overview</p>
        </div>
        <span className="round-icon">
          <ChartNoAxesCombined size={21} />
        </span>
      </div>
      <div className="donut-chart" style={{ background }}>
        <div>
          <strong>{shipments.length}</strong>
          <small>Shipments</small>
        </div>
      </div>
      <div className="chart-legend">
        {groups.map((group) => (
          <div key={group.label}>
            <span className="legend-dot" style={{ background: group.color }} />
            <span>{group.label}</span>
            <strong>{group.value}</strong>
          </div>
        ))}
      </div>
    </section>
  );
}

function Overview({ user, config, shipments, go, selectShipment }) {
  const stats = statCards(shipments, user.role);
  return (
    <>
      <section className="dashboard-hero">
        <div>
          <span className="dashboard-hero-kicker">
            <ShieldCheck size={15} /> {config.name} workspace
          </span>
          <h2>
            Good to see you,
            <br />
            {user.fullName.split(" ")[0]}.
          </h2>
          <p>{config.description}</p>
          <button
            className="button primary-button"
            onClick={() => go(config.primary)}
          >
            {config.primaryLabel}
            <ArrowUpRight size={18} />
          </button>
        </div>
        <div className="dashboard-hero-tag glass-dark">
          <span className="status-light" />
          <span>Account connected</span>
          <ShieldCheck size={19} />
        </div>
      </section>
      <div className="overview-heading">
        <h2>Operations overview</h2>
        <PreviewNote>Database records</PreviewNote>
      </div>
      <div className="stats-grid">
        {stats.map(([label, value, Icon, color]) => (
          <article className="glass-panel stat-card" key={label}>
            <div>
              <span className={`stat-icon ${color}`}>
                <Icon size={22} strokeWidth={1.75} />
              </span>
              <ArrowUpRight className="stat-arrow" size={17} />
            </div>
            <small>{label}</small>
            <strong>{String(value).padStart(2, "0")}</strong>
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

export default function Dashboard({ user, onLogout }) {
  const navigate = useNavigate();
  const params = useParams();
  const config = roleConfig[user.role] || roleConfig.customer;
  const section =
    config.sections.find(([id]) => id === params["*"])?.[0] || "overview";
  const title = config.sections.find(([id]) => id === section)[1];
  const [workspace, setWorkspace] = useState(null);
  const [loadError, setLoadError] = useState("");
  const [saving, setSaving] = useState(false);
  const refreshVersion = useRef(0);
  const [selectedId, setSelectedId] = useState("");
  const [menu, setMenu] = useState(false);
  const [noticeOpen, setNoticeOpen] = useState(false);
  const [error, setError] = useState("");
  const [signingOut, setSigningOut] = useState(false);
  const records = workspace?.shipments || [];
  const today = new Intl.DateTimeFormat("en-GB", {
    day: "numeric",
    month: "short",
    year: "numeric",
  }).format(new Date());

  const refreshWorkspace = useCallback(async () => {
    const version = ++refreshVersion.current;
    try {
      const data = await logisticsApi.workspace();
      if (version === refreshVersion.current) {
        setWorkspace(data);
        setLoadError("");
      }
    } catch (requestError) {
      if (version === refreshVersion.current) {
        if (requestError.status === 401) onLogout();
        else setLoadError(requestError.message);
      }
    }
  }, [onLogout]);

  useEffect(() => {
    refreshWorkspace();
    const timer = setInterval(refreshWorkspace, 20000);
    window.addEventListener("focus", refreshWorkspace);
    return () => {
      ++refreshVersion.current;
      clearInterval(timer);
      window.removeEventListener("focus", refreshWorkspace);
    };
  }, [refreshWorkspace]);

  function go(id) {
    navigate(id === "overview" ? "/dashboard" : `/dashboard/${id}`);
    setMenu(false);
  }
  function selectShipment(id) {
    setSelectedId(id);
    go("tracking");
  }
  async function mutate(action) {
    setError("");
    setSaving(true);
    try {
      const result = await action();
      ++refreshVersion.current;
      if (result.shipment) {
        setWorkspace((previous) => ({
          ...previous,
          shipments: [
            result.shipment,
            ...previous.shipments.filter(
              (item) => item.id !== result.shipment.id,
            ),
          ],
        }));
      }
      await refreshWorkspace();
      return result;
    } catch (requestError) {
      if (requestError.status === 401) onLogout();
      else setError(requestError.message);
      return null;
    } finally {
      setSaving(false);
    }
  }
  function updateShipment(id, assignment) {
    return mutate(() => logisticsApi.assign(id, assignment));
  }
  function updateStatus(id, status, details = {}) {
    return mutate(() => logisticsApi.updateStatus(id, status, details));
  }
  async function createBooking(details) {
    const result = await mutate(() => logisticsApi.book(details));
    if (result) selectShipment(result.shipment.id);
    return result;
  }
  function submitSupport(details) {
    return mutate(() => logisticsApi.submitSupport(details));
  }
  function resolveSupport(id) {
    return mutate(() => logisticsApi.resolveSupport(id));
  }
  async function handleLogout() {
    setSigningOut(true);
    try {
      await authApi.logout();
      navigate("/", { replace: true });
      onLogout();
    } catch (requestError) {
      setError(requestError.message);
      setSigningOut(false);
    }
  }

  function renderSection() {
    if (!workspace)
      return (
        <section className="glass-panel module-card empty-state">
          <Package size={30} />
          <h2>
            {loadError
              ? "Unable to load your workspace"
              : "Loading your workspace…"}
          </h2>
          {loadError && (
            <button
              className="button secondary-button"
              onClick={refreshWorkspace}
            >
              Try again
            </button>
          )}
        </section>
      );
    if (section === "overview")
      return (
        <Overview
          user={user}
          config={config}
          shipments={records}
          go={go}
          selectShipment={selectShipment}
        />
      );
    if (section === "book")
      return (
        <BookingForm
          onCreate={createBooking}
          saving={saving}
          rules={workspace.rules}
          preferences={workspace.preferences}
        />
      );
    if (section === "tracking")
      return (
        <TrackingPanel
          key={selectedId}
          shipments={records}
          initialId={selectedId}
          onStatusChange={updateStatus}
          onAssign={updateShipment}
          warehouses={workspace.warehouses}
          agents={workspace.agents}
          onSuggest={logisticsApi.suggestAllocation}
          onOperation={(id, operation) =>
            mutate(() => operationsApi.shipmentOperation(id, operation))
          }
          onPriority={
            user.role === "admin"
              ? (id, priority) =>
                  mutate(() => operationsApi.setPriority(id, priority))
              : undefined
          }
          saving={saving}
        />
      );
    if (section === "warehouses")
      return user.role === "admin" ? (
        <WarehouseManagement
          warehouses={workspace.warehouses}
          users={workspace.users || []}
          onSave={(id, details) =>
            mutate(() => operationsApi.saveWarehouse(id, details))
          }
          saving={saving}
        />
      ) : (
        <WarehouseView warehouses={workspace.warehouses} />
      );
    if (section === "incoming")
      return (
        <ReceivingDesk
          shipments={records}
          onSelect={selectShipment}
          onOperation={(id, operation) =>
            mutate(() => operationsApi.shipmentOperation(id, operation))
          }
          saving={saving}
        />
      );
    if (section === "fleet")
      return (
        <FleetManagement
          fleet={workspace.fleet || []}
          agents={workspace.agents || []}
          readOnly={user.role !== "admin"}
          onSave={(id, details) =>
            mutate(() => operationsApi.saveVehicle(id, details))
          }
          saving={saving}
        />
      );
    if (section === "rules")
      return (
        <DeliveryRules
          rules={workspace.rules}
          onSave={(details) => mutate(() => operationsApi.saveRules(details))}
          saving={saving}
        />
      );
    if (section === "preferences")
      return (
        <DeliveryPreferences
          preferences={workspace.preferences}
          onSave={(details) =>
            mutate(() => operationsApi.savePreferences(details))
          }
          saving={saving}
        />
      );
    if (section === "notifications")
      return (
        <NotificationCenter
          notifications={workspace.notifications}
          onSelect={selectShipment}
        />
      );
    if (section === "inventory")
      return (
        <div className="inventory-view">
          <WarehouseView warehouses={workspace.warehouses} />
          <ShipmentModule
            title="Inventory records"
            shipments={records.filter((item) =>
              ["Booked", "Processing", "Ready for dispatch"].includes(
                item.status,
              ),
            )}
            onSelect={selectShipment}
          />
        </div>
      );
    if (section === "team")
      return (
        <UserManagement
          users={workspace.users || []}
          onSave={(id, details) =>
            mutate(() => operationsApi.saveUser(id, details))
          }
          saving={saving}
        />
      );
    if (section === "routes")
      return (
        <RouteView
          shipments={records}
          plans={workspace.routes}
          onSelect={selectShipment}
        />
      );
    if (section === "reports")
      return (
        <AnalyticsView
          shipments={records}
          warehouses={workspace.warehouses}
          agents={workspace.agents}
        />
      );
    if (section === "invoices") return <InvoiceView shipments={records} />;
    if (section === "support")
      return (
        <SupportView
          requests={workspace.supportRequests}
          shipments={records}
          onSubmit={submitSupport}
          onResolve={user.role === "admin" ? resolveSupport : undefined}
          onApproveReturn={
            user.role === "admin"
              ? (id) => mutate(() => operationsApi.approveReturn(id))
              : undefined
          }
          onSelect={selectShipment}
          saving={saving}
        />
      );
    const filtered =
      section === "incoming"
        ? records.filter((item) =>
            ["Booked", "Processing"].includes(item.status),
          )
        : section === "dispatch"
          ? records.filter((item) =>
              ["Ready for dispatch", "In transit", "Out for delivery"].includes(
                item.status,
              ),
            )
          : section === "history"
            ? records.filter((item) => item.status === "Delivered")
            : records;
    return (
      <ShipmentModule
        title={title}
        shipments={filtered}
        onSelect={selectShipment}
      />
    );
  }

  return (
    <main className="dashboard-shell">
      <aside className={`sidebar glass-panel ${menu ? "sidebar-open" : ""}`}>
        <div className="sidebar-top">
          <Brand to="/dashboard" />
          <button
            className="icon-button sidebar-close"
            onClick={() => setMenu(false)}
            aria-label="Close menu"
          >
            <X size={22} />
          </button>
        </div>
        <div className="workspace-switch">
          <span className="workspace-icon">
            <ShieldCheck size={21} />
          </span>
          <div>
            <strong>{config.name}</strong>
            <small>Workspace</small>
          </div>
          <ChevronDown size={16} />
        </div>
        <nav aria-label="Workspace navigation">
          <span className="nav-caption">WORKSPACE</span>
          {config.sections.map(([id, label, icon]) => {
            const Icon = icons[icon];
            return (
              <NavLink
                end={id === "overview"}
                to={id === "overview" ? "/dashboard" : `/dashboard/${id}`}
                key={id}
                className={section === id ? "nav-item active" : "nav-item"}
                onClick={() => {
                  setMenu(false);
                  if (id === "tracking") setSelectedId("");
                }}
              >
                <Icon size={20} strokeWidth={1.75} />
                <span>{label}</span>
              </NavLink>
            );
          })}
        </nav>
        <div className="sidebar-bottom">
          <Link to="/" className="nav-item">
            <ArrowUpRight size={19} />
            <span>Visit website</span>
          </Link>
          <button
            className="nav-item signout"
            onClick={handleLogout}
            disabled={signingOut}
          >
            <LogOut size={19} />
            <span>{signingOut ? "Signing out…" : "Sign out"}</span>
          </button>
          <div className="sidebar-profile">
            <div className="avatar">{user.fullName[0].toUpperCase()}</div>
            <div>
              <strong>{user.fullName}</strong>
              <small>{config.name}</small>
            </div>
          </div>
        </div>
      </aside>
      {menu && (
        <button
          className="mobile-overlay"
          onClick={() => setMenu(false)}
          aria-label="Close navigation"
        />
      )}
      <section className="dashboard-content">
        <header className="dashboard-header">
          <div className="dashboard-heading">
            <button
              className="icon-button mobile-menu"
              onClick={() => setMenu(true)}
              aria-label="Open menu"
            >
              <Menu size={24} />
            </button>
            <div>
              <p>
                Workspace <span>/</span> {title}
              </p>
              <h1>{title}</h1>
            </div>
          </div>
          <div className="dashboard-tools">
            <span className="date-pill">
              <CalendarDays size={17} />
              {today}
            </span>
            <button
              className="icon-button glass-panel"
              type="button"
              onClick={refreshWorkspace}
              aria-label="Refresh workspace"
              title="Refresh workspace"
            >
              <RefreshCw size={18} />
            </button>
            <div className="notification-wrap">
              <button
                className="icon-button notification-button glass-panel"
                onClick={() => setNoticeOpen(!noticeOpen)}
                aria-label="Notifications"
                aria-expanded={noticeOpen}
              >
                <Bell size={21} />
              </button>
              {noticeOpen && (
                <div className="notifications glass-panel">
                  <div className="panel-title">
                    <h3>Notifications</h3>
                    <button
                      onClick={() => setNoticeOpen(false)}
                      className="icon-button"
                      aria-label="Close notifications"
                    >
                      <X size={17} />
                    </button>
                  </div>
                  <div className="notification-item">
                    <span className="round-icon">
                      <ShieldCheck size={19} />
                    </span>
                    <div>
                      <strong>
                        {workspace
                          ? "Workspace connected"
                          : "Account signed in"}
                      </strong>
                      <p>{user.email}</p>
                    </div>
                  </div>
                  {(workspace?.notifications || [])
                    .slice(0, 12)
                    .map((event) => (
                      <div className="notification-item" key={event.id}>
                        <span className="round-icon">
                          <Package size={20} />
                        </span>
                        <div>
                          <strong>
                            {event.shipmentId} · {event.status}
                          </strong>
                          <p>{new Date(event.occurredAt).toLocaleString()}</p>
                          <button
                            className="text-button"
                            onClick={() => {
                              selectShipment(event.shipmentId);
                              setNoticeOpen(false);
                            }}
                          >
                            Open tracking <ArrowRight size={14} />
                          </button>
                        </div>
                      </div>
                    ))}
                  <button
                    className="text-button"
                    onClick={() => {
                      go("notifications");
                      setNoticeOpen(false);
                    }}
                  >
                    View all notifications <ArrowRight size={14} />
                  </button>
                  {!workspace?.notifications.length && (
                    <p>No shipment updates yet.</p>
                  )}
                </div>
              )}
            </div>
            <div className="avatar header-avatar" title={user.fullName}>
              {user.fullName[0].toUpperCase()}
            </div>
          </div>
        </header>
        {(error || loadError) && (
          <p className="form-error" role="alert">
            {error || loadError}
          </p>
        )}
        {section !== "overview" && workspace && (
          <div className="workspace-preview">
            <PreviewNote>Database connected · changes saved</PreviewNote>
          </div>
        )}
        <div className="dashboard-view" key={section}>
          {renderSection()}
        </div>
        <footer className="dashboard-footer">
          <span>LogiFlow</span>
          <span>Smart Logistics Management Platform</span>
        </footer>
      </section>
    </main>
  );
}
