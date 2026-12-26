import { Link, useLocation } from "react-router-dom";
import { ArrowLeft } from "lucide-react";
import PublicNav from "../components/PublicNav.jsx";
import { PreviewNote, TrackingPanel } from "../components/ShipmentViews.jsx";
import { logisticsApi } from "../api.js";

export default function Track({ user, demoAccounts }) {
  const { state, key } = useLocation();
  return (
    <main className="public-track">
      <PublicNav user={user} />
      <section className="public-track-content">
        <Link to="/" className="back-link">
          <ArrowLeft size={16} /> Back to home
        </Link>
        <h1>Track your parcel</h1>
        <p>Enter your tracking ID to see the latest shipment updates.</p>
        {demoAccounts && (
          <PreviewNote>Try demo tracking ID LF-20481</PreviewNote>
        )}
        <TrackingPanel
          key={key}
          initialPublicShipment={state?.shipment}
          initialId={state?.shipment?.id}
          shipments={[]}
          onLookup={logisticsApi.track}
        />
      </section>
    </main>
  );
}
