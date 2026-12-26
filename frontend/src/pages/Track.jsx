import { Link } from "react-router-dom";
import { ArrowLeft } from "lucide-react";
import { PublicNav } from "./Home.jsx";
import { PreviewNote, TrackingPanel } from "../components/ShipmentViews.jsx";
import { logisticsApi } from "../api.js";

export default function Track({ user, demoAccounts }) {
  return (
    <main className="public-track">
      <PublicNav user={user} compact />
      <section className="public-track-content">
        <Link to="/" className="back-link">
          <ArrowLeft size={16} /> Back to home
        </Link>
        <div className="section-kicker">
          <span /> SHIPMENT TRACKING
        </div>
        <h1>Follow every mile.</h1>
        <p>Enter your tracking ID to see the latest shipment updates.</p>
        {demoAccounts && (
          <PreviewNote>Try demo tracking ID LF-20481</PreviewNote>
        )}
        <TrackingPanel shipments={[]} onLookup={logisticsApi.track} />
      </section>
    </main>
  );
}
