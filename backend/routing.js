const locations = {
  Mumbai: [19.076, 72.8777],
  Delhi: [28.6139, 77.209],
  Pune: [18.5204, 73.8567],
  Bengaluru: [12.9716, 77.5946],
  Chennai: [13.0827, 80.2707],
  Jaipur: [26.9124, 75.7873],
};
const servicePriority = { "Same-day": 0, Express: 1, Standard: 2 };
const priorityOrder = { Urgent: 0, High: 1, Normal: 2 };
const plannedStatuses = [
  "Ready for dispatch",
  "In transit",
  "Out for delivery",
  "Delayed",
];

function estimateDistance(from, to) {
  const [lat1, lon1] = locations[from];
  const [lat2, lon2] = locations[to];
  const radians = (degrees) => (degrees * Math.PI) / 180;
  const a =
    Math.sin(radians(lat2 - lat1) / 2) ** 2 +
    Math.cos(radians(lat1)) *
      Math.cos(radians(lat2)) *
      Math.sin(radians(lon2 - lon1) / 2) ** 2;
  const straightLine = 6371 * 2 * Math.asin(Math.min(1, Math.sqrt(a)));
  return Math.max(5, Math.round(straightLine * 1.25));
}

// Prioritize urgent services, then select the closest destination in that priority group.
// Distances are an approximation between city centers, and not GPS or road navigation.
export function planRoutes(shipments, agents) {
  return agents
    .map((agent) => {
      const remaining = shipments.filter(
        (shipment) =>
          shipment.agentId === agent.id &&
          plannedStatuses.includes(shipment.status) &&
          locations[shipment.destination],
      );
      const start = locations[agent.city] ? agent.city : remaining[0]?.origin;
      let current = start;
      const stops = [];
      while (remaining.length && current) {
        remaining.sort(
          (a, b) =>
            priorityOrder[a.priority || "Normal"] -
              priorityOrder[b.priority || "Normal"] ||
            servicePriority[a.service] - servicePriority[b.service] ||
            estimateDistance(current, a.destination) -
              estimateDistance(current, b.destination),
        );
        const shipment = remaining.shift();
        const distanceKm = estimateDistance(current, shipment.destination);
        const estimatedMinutes = Math.ceil((distanceKm / 45) * 60 + 15);
        stops.push({
          shipmentId: shipment.id,
          fromCity: current,
          destination: shipment.destination,
          distanceKm,
          estimatedMinutes,
        });
        current = shipment.destination;
      }
      return {
        agentId: agent.id,
        agentName: agent.name,
        startCity: start,
        stops,
        totalDistanceKm: stops.reduce((sum, stop) => sum + stop.distanceKm, 0),
        estimatedMinutes: stops.reduce(
          (sum, stop) => sum + stop.estimatedMinutes,
          0,
        ),
      };
    })
    .filter((plan) => plan.stops.length);
}
