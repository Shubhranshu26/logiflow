import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { ArrowRight, ArrowUpRight, MapPin, ScanLine } from "lucide-react";
import PublicNav from "../components/PublicNav.jsx";
import { cities, roleConfig } from "../workflow.js";
import { logisticsApi } from "../api.js";
import {
  deliveryHours,
  estimateDistance,
} from "../../../shared/routeEstimate.mjs";

function ParcelLookup() {
  const navigate = useNavigate();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  async function lookup(event) {
    event.preventDefault();
    const id = new FormData(event.currentTarget).get("id").trim();
    if (!id) return setError("Enter your tracking ID.");
    setBusy(true);
    setError("");
    try {
      const { shipment } = await logisticsApi.track(id);
      navigate("/track", { state: { shipment } });
    } catch (failure) {
      setError(failure.message);
    } finally {
      setBusy(false);
    }
  }
  return (
    <form className="lookup-slip" onSubmit={lookup}>
      <label htmlFor="parcel-id">
        <ScanLine size={20} /> Track a parcel
      </label>
      <div>
        <input
          id="parcel-id"
          name="id"
          placeholder="Enter tracking ID"
          required
        />
        <button aria-label="Look up shipment" disabled={busy}>
          {busy ? "…" : <ArrowRight size={22} />}
        </button>
      </div>
      {error && <p role="alert">{error}</p>}
    </form>
  );
}

export default function Home({ user }) {
  const [origin, setOrigin] = useState("Mumbai");
  const [destination, setDestination] = useState("Pune");
  const distance = estimateDistance(origin, destination);
  const bookingLink = user
    ? `/dashboard/${roleConfig[user.role].primary}`
    : "/register";
  return (
    <main className="dispatch-page">
      <PublicNav user={user} />
      <section className="dispatch-cover" id="services">
        <img src="/images/logistics-hero.jpg" alt="" />
        <div className="dispatch-intro">
          <h1>
            Where’s your
            <br />
            <em>parcel headed?</em>
          </h1>
          <p>Book a pickup, find a parcel or plan your next delivery.</p>
          <Link className="site-action" to={bookingLink}>
            {user ? roleConfig[user.role].primaryLabel : "Book a shipment"}{" "}
            <ArrowUpRight size={18} />
          </Link>
        </div>
        <ParcelLookup />
      </section>
      <section className="route-board" id="workflow">
        <div>
          <MapPin size={24} />
          <h2>Plan your route</h2>
          <p>
            Explore our six delivery cities. Distances are estimates between
            city centers.
          </p>
        </div>
        <div className="route-fields">
          <label>
            Pickup city
            <select value={origin} onChange={(e) => setOrigin(e.target.value)}>
              {cities.map((city) => (
                <option key={city}>{city}</option>
              ))}
            </select>
          </label>
          <label>
            Destination city
            <select
              value={destination}
              onChange={(e) => setDestination(e.target.value)}
            >
              {cities.map((city) => (
                <option key={city}>{city}</option>
              ))}
            </select>
          </label>
          <output aria-live="polite">
            {distance.toLocaleString()} km{" "}
            <span>
              Approx. {Math.ceil(deliveryHours(distance, "Standard"))} hours by
              Standard service
            </span>
          </output>
        </div>
      </section>
    </main>
  );
}
