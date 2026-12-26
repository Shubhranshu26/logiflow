import { Link } from "react-router-dom";
import { ArrowUpRight } from "lucide-react";
import PublicNav from "../components/PublicNav.jsx";
import { cities, roleConfig } from "../workflow.js";

const handoffs = [
  [
    "Booking",
    "The sender picks two cities, checks the price and gets a tracking ID.",
  ],
  [
    "At the warehouse",
    "The warehouse team checks the parcel, packs it and records the handoff.",
  ],
  [
    "On the road",
    "The delivery agent updates the shipment and confirms when it arrives.",
  ],
];

export default function Home({ user }) {
  const bookingLink = user
    ? `/dashboard/${roleConfig[user.role].primary}`
    : "/register";
  return (
    <main className="dispatch-page">
      <PublicNav user={user} />
      <section className="dispatch-cover" id="services">
        <div className="dispatch-intro">
          <h1>Where’s your parcel headed?</h1>
          <p>
            Choose your pickup and delivery cities to check the distance,
            delivery time and price.
          </p>
          <Link className="site-action" to={bookingLink}>
            {user ? roleConfig[user.role].primaryLabel : "Book a shipment"}{" "}
            <ArrowUpRight size={18} />
          </Link>
        </div>
        <img
          src="/images/logistics-hero.jpg"
          alt="Freight truck on a country road"
        />
      </section>
      <section className="coverage">
        <h2>Pickup & delivery cities</h2>
        <p>{cities.join(" · ")}</p>
      </section>
      <section className="handoffs" id="workflow">
        <h2>What happens after booking?</h2>
        <dl>
          {handoffs.map(([stage, detail]) => (
            <div key={stage}>
              <dt>{stage}</dt>
              <dd>{detail}</dd>
            </div>
          ))}
        </dl>
      </section>
    </main>
  );
}
