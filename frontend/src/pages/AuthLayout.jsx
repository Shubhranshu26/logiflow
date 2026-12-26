import PublicNav from "../components/PublicNav.jsx";

export default function AuthLayout({ title, subtitle, children }) {
  return (
    <main className="account-page">
      <PublicNav />
      <div className="account-layout">
        <section className="account-form">
          <h1>{title}</h1>
          <p className="auth-subtitle">{subtitle}</p>
          {children}
        </section>
        <aside className="account-photo">
          <a href="/track">
            <span>Already sent a parcel?</span>Track a shipment ↗
          </a>
        </aside>
      </div>
    </main>
  );
}
