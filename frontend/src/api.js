const API_URL = import.meta.env.VITE_API_URL || "/api";

async function apiRequest(path, options = {}) {
  const response = await fetch(`${API_URL}${path}`, {
    credentials: "include",
    headers: {
      "Content-Type": "application/json",
      ...options.headers,
    },
    ...options,
  });

  const data = await response.json().catch(() => null);

  if (!response.ok || !data) {
    const error = new Error(
      data?.message || "The logistics API did not return a valid response.",
    );
    error.status = response.status;
    throw error;
  }

  return data;
}

export const authApi = {
  register: (details) =>
    apiRequest("/auth/register", {
      method: "POST",
      body: JSON.stringify(details),
    }),
  login: (details) =>
    apiRequest("/auth/login", {
      method: "POST",
      body: JSON.stringify(details),
    }),
  logout: () => apiRequest("/auth/logout", { method: "POST" }),
  currentUser: () => apiRequest("/auth/me"),
  health: () => apiRequest("/health"),
  dashboard: () => apiRequest("/dashboard"),
};

export const logisticsApi = {
  workspace: () => apiRequest("/workspace"),
  track: (id) => apiRequest(`/tracking/${encodeURIComponent(id)}`),
  book: (details) =>
    apiRequest("/shipments", {
      method: "POST",
      body: JSON.stringify(details),
    }),
  updateStatus: (id, status, details = {}) =>
    apiRequest(`/shipments/${encodeURIComponent(id)}/status`, {
      method: "PATCH",
      body: JSON.stringify({ status, ...details }),
    }),
  assign: (id, assignment) =>
    apiRequest(`/shipments/${encodeURIComponent(id)}/assignment`, {
      method: "PATCH",
      body: JSON.stringify(assignment),
    }),
  invoice: (id) => apiRequest(`/shipments/${encodeURIComponent(id)}/invoice`),
  suggestAllocation: (id) =>
    apiRequest(`/shipments/${encodeURIComponent(id)}/allocation`),
  submitSupport: (details) =>
    apiRequest("/support", {
      method: "POST",
      body: JSON.stringify(details),
    }),
  resolveSupport: (id) =>
    apiRequest(`/support/${id}`, {
      method: "PATCH",
      body: JSON.stringify({ status: "Resolved" }),
    }),
};

export const operationsApi = {
  saveUser: (id, details) =>
    apiRequest(id ? `/operations/users/${id}` : "/operations/users", {
      method: id ? "PATCH" : "POST",
      body: JSON.stringify(details),
    }),
  saveWarehouse: (id, details) =>
    apiRequest(id ? `/operations/warehouses/${id}` : "/operations/warehouses", {
      method: id ? "PATCH" : "POST",
      body: JSON.stringify(details),
    }),
  saveVehicle: (id, details) =>
    apiRequest(id ? `/operations/fleet/${id}` : "/operations/fleet", {
      method: id ? "PATCH" : "POST",
      body: JSON.stringify(details),
    }),
  saveRules: (details) =>
    apiRequest("/operations/rules", {
      method: "PATCH",
      body: JSON.stringify(details),
    }),
  savePreferences: (details) =>
    apiRequest("/operations/preferences", {
      method: "PATCH",
      body: JSON.stringify(details),
    }),
  shipmentOperation: (id, operation) =>
    apiRequest(`/operations/shipments/${encodeURIComponent(id)}/operation`, {
      method: "PATCH",
      body: JSON.stringify({ operation }),
    }),
  setPriority: (id, priority) =>
    apiRequest(`/operations/shipments/${encodeURIComponent(id)}/priority`, {
      method: "PATCH",
      body: JSON.stringify({ priority }),
    }),
  approveReturn: (id) =>
    apiRequest(`/operations/support/${id}/return`, { method: "POST" }),
};
