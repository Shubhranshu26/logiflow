export const stages = [
  "Booked",
  "Processing",
  "Ready for dispatch",
  "In transit",
  "Out for delivery",
  "Delivered",
];

export const roleConfig = {
  admin: {
    name: "Administrator",
    description:
      "Manage shipments, warehouse operations and delivery performance.",
    sections: [
      ["overview", "Overview", "LayoutDashboard"],
      ["shipments", "Shipments", "Package"],
      ["warehouses", "Warehouses", "Warehouse"],
      ["team", "People & agents", "Users"],
      ["fleet", "Fleet management", "Truck"],
      ["rules", "Delivery rules", "Settings2"],
      ["tracking", "Tracking", "MapPin"],
      ["routes", "Route planning", "Route"],
      ["reports", "Analytics & reports", "ChartNoAxesCombined"],
      ["support", "Support & returns", "MessageCircle"],
      ["notifications", "Notifications", "Bell"],
    ],
    primary: "shipments",
    primaryLabel: "Review shipments",
  },
  customer: {
    name: "Customer",
    description: "Book, manage and follow your shipments from one place.",
    sections: [
      ["overview", "Overview", "LayoutDashboard"],
      ["book", "Book a shipment", "Plus"],
      ["shipments", "My shipments", "Package"],
      ["tracking", "Track shipment", "MapPin"],
      ["invoices", "Invoices", "ReceiptText"],
      ["preferences", "Delivery preferences", "Settings2"],
      ["support", "Support & returns", "MessageCircle"],
      ["notifications", "Notifications", "Bell"],
    ],
    primary: "book",
    primaryLabel: "New shipment",
  },
  warehouse_manager: {
    name: "Warehouse manager",
    description:
      "Coordinate incoming parcels, inventory and warehouse dispatch.",
    sections: [
      ["overview", "Overview", "LayoutDashboard"],
      ["incoming", "Receiving", "PackageOpen"],
      ["inventory", "Inventory", "Boxes"],
      ["dispatch", "Dispatch", "Truck"],
      ["warehouses", "My warehouse", "Warehouse"],
      ["tracking", "Shipment records", "MapPin"],
      ["notifications", "Notifications", "Bell"],
    ],
    primary: "incoming",
    primaryLabel: "Receive parcels",
  },
  delivery_agent: {
    name: "Delivery agent",
    description:
      "Plan your deliveries, review tasks and update shipment progress.",
    sections: [
      ["overview", "Overview", "LayoutDashboard"],
      ["assignments", "Assigned deliveries", "Package"],
      ["routes", "My routes", "Route"],
      ["fleet", "My vehicle", "Truck"],
      ["tracking", "Tracking", "MapPin"],
      ["history", "Delivery history", "History"],
      ["support", "Delivery support", "MessageCircle"],
      ["notifications", "Notifications", "Bell"],
    ],
    primary: "assignments",
    primaryLabel: "View assignments",
  },
};

export const currency = (amount) =>
  new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    maximumFractionDigits: 0,
  }).format(amount);

export function statusClass(status) {
  if (["Delivered", "Operational", "Available", "Resolved"].includes(status))
    return "success";
  if (["In transit", "Out for delivery", "On route"].includes(status))
    return "transit";
  if (
    ["Delayed", "Cancelled", "Failed", "Inactive", "Unavailable"].includes(
      status,
    )
  )
    return "danger";
  return "pending";
}

export const cities = [
  "Mumbai",
  "Delhi",
  "Pune",
  "Bengaluru",
  "Chennai",
  "Jaipur",
];
export const priorities = ["Normal", "High", "Urgent"];
export const services = ["Standard", "Express", "Same-day"];
export const deliveryWindows = [
  "Any time",
  "Morning (9 AM–12 PM)",
  "Afternoon (12–5 PM)",
  "Evening (5–8 PM)",
];
