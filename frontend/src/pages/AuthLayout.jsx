import { Link } from "react-router-dom";
import { ArrowLeft, Box, Check, ShieldCheck, Truck } from "lucide-react";
import Brand from "../components/Brand.jsx";

export default function AuthLayout({ title, subtitle, children }) {
  return (
    <main className="auth-page">
      <section className="auth-visual">
        <Brand light />
        <div className="auth-visual-copy">
          <span className="hero-kicker">
            <span /> LOGISTICS, REIMAGINED
          </span>
          <h1>
            Every delivery.
            <br />
            <em>Made simpler.</em>
          </h1>
          <p>
            Your connected workspace for booking, processing, moving and
            tracking shipments.
          </p>
        </div>
        <div className="auth-visual-card glass-dark">
          <span className="auth-visual-icon">
            <Truck size={25} />
          </span>
          <div>
            <strong>One connected journey</strong>
            <small>
              <Box size={13} /> Booked <Check size={13} /> Processed{" "}
              <Check size={13} /> Delivered
            </small>
          </div>
          <ShieldCheck size={25} className="mint-text" />
        </div>
      </section>
      <section className="form-panel">
        <div className="auth-top">
          <Link className="back-link" to="/">
            <ArrowLeft size={16} /> Back to home
          </Link>
          <Brand />
        </div>
        <div className="auth-card glass-panel">
          <span className="auth-card-icon">
            <ShieldCheck size={27} strokeWidth={1.7} />
          </span>
          <h2>{title}</h2>
          <p className="auth-subtitle">{subtitle}</p>
          {children}
        </div>
        <div className="auth-footer">
          <ShieldCheck size={15} /> Secure, role-based access
        </div>
      </section>
    </main>
  );
}
