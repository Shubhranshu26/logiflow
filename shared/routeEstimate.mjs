export const locations = {
  Mumbai: [19.076, 72.8777],
  Delhi: [28.6139, 77.209],
  Pune: [18.5204, 73.8567],
  Bengaluru: [12.9716, 77.5946],
  Chennai: [13.0827, 80.2707],
  Jaipur: [26.9124, 75.7873],
};

export function estimateDistance(from, to) {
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

export function deliveryHours(distance, service, handlingHours = 4) {
  const minimum = { Standard: 72, Express: 24, "Same-day": 8 }[service];
  return Math.max(minimum, distance / 50 + handlingHours);
}
