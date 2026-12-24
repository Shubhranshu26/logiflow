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
      ["team", "Team & agents", "Users"],
      ["tracking", "Tracking", "MapPin"],
      ["routes", "Route planning", "Route"],
      ["reports", "Analytics & reports", "ChartNoAxesCombined"],
      ["support", "Support & returns", "MessageCircle"],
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
      ["support", "Support & returns", "MessageCircle"],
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
      ["tracking", "Tracking", "MapPin"],
      ["history", "Delivery history", "History"],
      ["support", "Delivery support", "MessageCircle"],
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
