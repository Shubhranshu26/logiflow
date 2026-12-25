import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { ArrowRight, Eye, EyeOff, LockKeyhole, Mail } from "lucide-react";
import { authApi } from "../api.js";
import AuthLayout from "./AuthLayout.jsx";

const demoAccounts = [
  {
    name: "Customer",
    email: "customer@logiflow.test",
    password: "Customer@123",
  },
  { name: "Admin", email: "admin@logiflow.test", password: "Admin@123" },
  {
    name: "Warehouse",
    email: "warehouse@logiflow.test",
    password: "Warehouse@123",
  },
  { name: "Agent", email: "agent@logiflow.test", password: "Agent@123" },
];

export default function Login({ onAuthenticated, demoAccounts: demoEnabled }) {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const navigate = useNavigate();

  async function handleSubmit(event) {
    event.preventDefault();
    setError("");
    setLoading(true);
    try {
      const data = await authApi.login({ email, password });
      onAuthenticated(data.user);
      navigate("/dashboard");
    } catch (requestError) {
      setError(requestError.message);
    } finally {
      setLoading(false);
    }
  }

  return (
    <AuthLayout
      title="Welcome back."
      subtitle="Sign in to your LogiFlow workspace."
    >
      <form className="auth-form" onSubmit={handleSubmit}>
        <label>
          Email address
          <span className="input-shell">
            <Mail size={18} />
            <input
              type="email"
              autoComplete="email"
              value={email}
              onChange={(event) => setEmail(event.target.value)}
              placeholder="you@example.com"
              required
            />
          </span>
        </label>
        <label>
          Password
          <span className="input-shell">
            <LockKeyhole size={18} />
            <input
              type={showPassword ? "text" : "password"}
              autoComplete="current-password"
              value={password}
              onChange={(event) => setPassword(event.target.value)}
              placeholder="Enter your password"
              required
            />
            <button
              className="password-toggle"
              type="button"
              onClick={() => setShowPassword(!showPassword)}
              aria-label={showPassword ? "Hide password" : "Show password"}
            >
              {showPassword ? <EyeOff size={18} /> : <Eye size={18} />}
            </button>
          </span>
        </label>
        {error && (
          <p className="form-error" role="alert">
            {error}
          </p>
        )}
        <button className="button dark-button auth-submit" disabled={loading}>
          {loading ? "Signing in…" : "Sign in"} <ArrowRight size={19} />
        </button>
      </form>
      <p className="auth-switch">
        New to LogiFlow? <Link to="/register">Create an account</Link>
      </p>
      {demoEnabled && (
        <div className="demo-access">
          <p>Try a demo workspace</p>
          <div>
            {demoAccounts.map((account) => (
              <button
                type="button"
                key={account.name}
                onClick={() => {
                  setEmail(account.email);
                  setPassword(account.password);
                  setError("");
                }}
              >
                {account.name}
              </button>
            ))}
          </div>
          <small>Select a role to fill in its demo credentials.</small>
        </div>
      )}
    </AuthLayout>
  );
}
