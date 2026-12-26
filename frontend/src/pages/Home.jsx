import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import {
  ArrowDown,
  ArrowRight,
  ArrowUpRight,
  Check,
  ChevronRight,
  CircleDot,
  Globe2,
  MapPin,
  Menu,
  Package,
  Route,
  Truck,
  Warehouse,
  X,
} from "lucide-react";
import Brand from "../components/Brand.jsx";

const services = [
  {
    icon: Package,
    title: "Effortless shipping",
    description:
      "Book your parcel, choose a delivery service and estimate your shipping costs in one place.",
    link: "Start shipping",
    to: "/register",
    color: "green",
  },
  {
    icon: Warehouse,
    title: "Organised warehousing",
    description:
      "Connect incoming parcels, inventory and dispatch operations through one coordinated workspace.",
    link: "Explore the workflow",
    to: "#workflow",
    color: "blue",
  },
  {
    icon: Route,
    title: "Smarter deliveries",
    description:
      "Follow each shipment through its journey with tracking, delivery planning and status updates.",
    link: "Explore tracking",
    to: "/track",
    color: "cream",
  },
];

const steps = [
  {
    icon: Package,
    title: "Book",
    text: "Create your shipment and choose a service.",
  },
  {
    icon: Warehouse,
    title: "Process",
    text: "Review, receive and prepare the parcel.",
  },
  {
    icon: Truck,
    title: "Deliver",
    text: "Assign a route and coordinate dispatch.",
  },
  {
    icon: Check,
    title: "Confirm",
    text: "Track progress and confirm arrival.",
  },
];

export function PublicNav({ user, compact = false }) {
  const [open, setOpen] = useState(false);
  return (
    <header className={`public-nav ${compact ? "public-nav-compact" : ""}`}>
      <Brand light={!compact} />
      <nav
        className={open ? "public-links is-open" : "public-links"}
        aria-label="Main navigation"
      >
        <Link to="/" onClick={() => setOpen(false)}>
          Home
        </Link>
        <a href="/#services" onClick={() => setOpen(false)}>
          Solutions
        </a>
        <a href="/#workflow" onClick={() => setOpen(false)}>
          How it works
        </a>
        <Link to="/track" onClick={() => setOpen(false)}>
          Track shipment
        </Link>
      </nav>
      <Link className="button nav-signin" to={user ? "/dashboard" : "/login"}>
        {user ? "Workspace" : "Sign in"} <ArrowUpRight size={17} />
      </Link>
      <button
        className="menu-toggle icon-button"
        onClick={() => setOpen(!open)}
        aria-label={open ? "Close navigation" : "Open navigation"}
        aria-expanded={open}
      >
        {open ? <X /> : <Menu />}
      </button>
    </header>
  );
}

function DeliveryCard() {
  return (
    <div className="hero-tracking glass-dark">
      <div className="tracking-head">
        <span className="hero-tracking-icon">
          <Package size={23} />
        </span>
        <div>
          <small>Shipment preview</small>
          <strong>LF-20481</strong>
        </div>
        <span className="live-badge">
          <span /> In transit
        </span>
      </div>
      <div className="hero-route">
        <div>
          <MapPin size={15} /> Mumbai
        </div>
        <div className="route-line">
          <span />
          <Truck size={19} />
          <span />
        </div>
        <div>
          Delhi <CircleDot size={15} />
        </div>
      </div>
      <div className="tracking-meter">
        <span />
      </div>
      <div className="tracking-foot">
        <span>On the way</span>
        <span>
          Estimated arrival <b>Tomorrow</b>
        </span>
      </div>
    </div>
  );
}

export default function Home({ user }) {
  useEffect(() => {
    if (window.location.hash)
      document.querySelector(window.location.hash)?.scrollIntoView();
    const observer = new IntersectionObserver(
      (entries) =>
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            entry.target.classList.add("revealed");
            observer.unobserve(entry.target);
          }
        }),
      { threshold: 0.12 },
    );
    document
      .querySelectorAll(".reveal")
      .forEach((element) => observer.observe(element));
    return () => observer.disconnect();
  }, []);

  return (
    <main className="home-page">
      <section className="home-hero">
        <PublicNav user={user} />
        <div className="hero-content">
          <div className="hero-copy">
            <div className="hero-kicker">
              <span /> CONNECTED LOGISTICS
            </div>
            <h1>
              Moving goods.
              <br />
              <em>Moving forward.</em>
            </h1>
            <p>
              From the first booking to the final doorstep, bring your entire
              logistics journey together in one intelligent platform.
            </p>
            <div className="hero-actions">
              <Link
                className="button primary-button"
                to={user ? "/dashboard" : "/register"}
              >
                Get started <ArrowUpRight size={20} />
              </Link>
              <Link className="button glass-button" to="/track">
                Track a shipment <ArrowRight size={18} />
              </Link>
            </div>
          </div>
          <DeliveryCard />
        </div>
        <div className="hero-bottom">
          <span>
            <Globe2 size={18} /> One platform. Every destination.
          </span>
          <a href="#services" className="scroll-link">
            Explore <ArrowDown size={18} />
          </a>
        </div>
      </section>
      <section className="home-section services-section" id="services">
        <div className="section-heading reveal">
          <div>
            <div className="section-kicker">
              <span /> THE LOGIFLOW EXPERIENCE
            </div>
            <h2>
              Every mile.
              <br /> <em>In sync.</em>
            </h2>
          </div>
          <p>
            Designed to make the complex simple, from the customer who sends a
            parcel to the teams that keep it moving.
          </p>
        </div>
        <div className="services-grid">
          {services.map(({ icon: Icon, ...service }) => (
            <article
              className={`service-card service-${service.color} reveal`}
              key={service.title}
            >
              <span className="service-icon">
                <Icon size={34} strokeWidth={1.55} />
              </span>
              <div>
                <h3>{service.title}</h3>
                <p>{service.description}</p>
              </div>
              {service.to.startsWith("#") ? (
                <a className="service-link" href={service.to}>
                  {service.link}
                  <ArrowUpRight size={19} />
                </a>
              ) : (
                <Link className="service-link" to={service.to}>
                  {service.link}
                  <ArrowUpRight size={19} />
                </Link>
              )}
            </article>
          ))}
        </div>
      </section>
      <section className="workflow-section home-section" id="workflow">
        <div className="section-heading reveal">
          <div>
            <div className="section-kicker">
              <span /> HOW IT WORKS
            </div>
            <h2>
              A better way
              <br />
              to <em>get there.</em>
            </h2>
          </div>
          <p>
            Four connected stages guide a parcel from booking and warehouse
            processing to dispatch and delivery confirmation.
          </p>
        </div>
        <div className="workflow-steps reveal">
          {steps.map(({ icon: Icon, title, text }, index) => (
            <article key={title}>
              <span className="step-icon">
                <Icon size={27} strokeWidth={1.75} />
              </span>
              <h3>{title}</h3>
              <p>{text}</p>
              {index !== steps.length - 1 && (
                <ChevronRight className="step-arrow" />
              )}
            </article>
          ))}
        </div>
      </section>
      <section className="home-cta">
        <div>
          <h2>Ready to get moving?</h2>
          <p>Your next shipment starts here.</p>
        </div>
        <Link
          to={user ? "/dashboard" : "/register"}
          className="button primary-button"
        >
          Open your workspace <ArrowUpRight size={20} />
        </Link>
      </section>
      <footer className="home-footer">
        <Brand />
        <span>Smart Logistics Management Platform</span>
        <div>
          <Link to="/track">Tracking</Link>
          <Link to="/login">Sign in</Link>
        </div>
      </footer>
    </main>
  );
}
