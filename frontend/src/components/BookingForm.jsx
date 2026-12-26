import { useState } from "react";
import { ArrowRight, Package, Truck } from "lucide-react";
import {
  estimateDistance,
  deliveryHours,
} from "../../../shared/routeEstimate.mjs";
import { cities, currency, deliveryWindows, priorities } from "../workflow.js";
import { PreviewNote } from "./ShipmentViews.jsx";

export default function BookingForm({ onCreate, saving, rules, preferences }) {
  const [form, setForm] = useState({
    sender: "",
    recipient: "",
    origin: "Mumbai",
    destination: "Delhi",
    originAddress: "",
    destinationAddress: "",
    weight: "1",
    dimensions: "",
    category: "General",
    service: preferences?.service || "Standard",
    priority: "Normal",
    deliveryWindow: preferences?.deliveryWindow || "Any time",
    deliveryInstructions: preferences?.instructions || "",
  });
  const [error, setError] = useState("");
  const multiplier = { Standard: 1, Express: 1.5, "Same-day": 2 }[form.service];
  const rates = rules || {
    baseCharge: 65,
    perKg: 35,
    perKm: 0.6,
    highMultiplier: 1.15,
    urgentMultiplier: 1.3,
  };
  const priorityMultiplier = {
    Normal: 1,
    High: rates.highMultiplier,
    Urgent: rates.urgentMultiplier,
  }[form.priority];
  const distance = estimateDistance(form.origin, form.destination);
  const hours = deliveryHours(distance, form.service, rates.handlingHours);
  const estimate = Math.round(
    (rates.baseCharge +
      Number(form.weight) * rates.perKg +
      distance * rates.perKm) *
      multiplier *
      priorityMultiplier,
  );
  const field = (name) => ({
    name,
    value: form[name],
    onChange: (event) => setForm({ ...form, [name]: event.target.value }),
  });
  async function submit(event) {
    event.preventDefault();
    setError("");
    const result = await onCreate({ ...form, weight: Number(form.weight) });
    if (!result)
      setError(
        "Booking could not be created. Review the error at the top of the workspace and try again.",
      );
  }
  return (
    <form className="booking-grid" onSubmit={submit}>
      <section className="glass-panel module-card">
        <div className="panel-title">
          <div>
            <h2>Shipment details</h2>
            <p>Enter your pickup and delivery information.</p>
          </div>
          <span className="round-icon">
            <Package size={23} />
          </span>
        </div>
        <h3>Sender and receiver</h3>
        <div className="form-grid">
          <label>
            Sender name
            <input {...field("sender")} placeholder="Sender name" required />
          </label>
          <label>
            Recipient name
            <input
              {...field("recipient")}
              placeholder="Recipient name"
              required
            />
          </label>
          <label>
            Pickup city
            <select {...field("origin")}>
              {cities.map((city) => (
                <option key={city}>{city}</option>
              ))}
            </select>
          </label>
          <label>
            Destination city
            <select {...field("destination")}>
              {cities.map((city) => (
                <option key={city}>{city}</option>
              ))}
            </select>
          </label>
          <label>
            Pickup address
            <input
              {...field("originAddress")}
              placeholder="Street, locality, postcode"
              required
            />
          </label>
          <label>
            Delivery address
            <input
              {...field("destinationAddress")}
              placeholder="Street, locality, postcode"
              required
            />
          </label>
        </div>
        <h3>Parcel information</h3>
        <div className="form-grid">
          <label>
            Weight (kg)
            <input
              type="number"
              min="0.1"
              max="100"
              step="0.1"
              {...field("weight")}
              required
            />
          </label>
          <label>
            Estimated distance (km)
            <input name="distance" value={distance} readOnly />
          </label>
          <label>
            Estimated delivery time
            <input value={`About ${Math.ceil(hours)} hours`} readOnly />
          </label>
          <label>
            Dimensions (cm)
            <input {...field("dimensions")} placeholder="L × W × H" required />
          </label>
          <label>
            Category
            <select {...field("category")}>
              <option>General</option>
              <option>Documents</option>
              <option>Fragile</option>
              <option>Electronics</option>
            </select>
          </label>
        </div>
        <h3>Delivery service</h3>
        <div className="service-choice">
          {["Standard", "Express", "Same-day"].map((service) => (
            <label
              className={`choice-card ${form.service === service ? "chosen" : ""}`}
              key={service}
            >
              <input
                type="radio"
                name="service"
                checked={form.service === service}
                onChange={() => setForm({ ...form, service })}
              />
              <strong>{service}</strong>
              <small>
                {service === "Standard"
                  ? "3–5 days"
                  : service === "Express"
                    ? "1–2 days"
                    : "Priority delivery"}
              </small>
            </label>
          ))}
        </div>
        <h3>Delivery preferences</h3>
        <div className="form-grid">
          <label>
            Priority
            <select {...field("priority")}>
              {priorities.map((value) => (
                <option key={value}>{value}</option>
              ))}
            </select>
          </label>
          <label>
            Delivery window
            <select {...field("deliveryWindow")}>
              {deliveryWindows.map((value) => (
                <option key={value}>{value}</option>
              ))}
            </select>
          </label>
          <label className="wide-field">
            Instructions
            <textarea
              {...field("deliveryInstructions")}
              maxLength={500}
              placeholder="Optional delivery instructions"
              rows={3}
            />
          </label>
        </div>
        {error && (
          <p className="form-error" role="alert">
            {error}
          </p>
        )}
      </section>
      <aside className="glass-panel module-card quote-card">
        <span className="round-icon">
          <Truck size={24} />
        </span>
        <h2>Shipping estimate</h2>
        <p>Distance is approximate and based on city centers.</p>
        <div className="quote-total">
          <small>Estimated total</small>
          <strong>{currency(estimate)}</strong>
        </div>
        <div className="quote-lines">
          <span>
            Service <b>{form.service}</b>
          </span>
          <span>
            Priority <b>{form.priority}</b>
          </span>
          <span>
            Parcel weight <b>{form.weight || 0} kg</b>
          </span>
          <span>
            Distance <b>{distance} km</b>
          </span>
          <span>
            Estimated delivery <b>{Math.ceil(hours)} hr</b>
          </span>
        </div>
        <button className="button dark-button full-width" disabled={saving}>
          {saving ? "Creating booking…" : "Create shipment"}{" "}
          <ArrowRight size={18} />
        </button>
        <PreviewNote>
          Charges are validated when the booking is saved
        </PreviewNote>
      </aside>
    </form>
  );
}
