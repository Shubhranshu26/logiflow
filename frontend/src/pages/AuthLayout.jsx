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
        <img src="/images/logistics-hero.jpg" alt="" />
      </div>
    </main>
  );
}
