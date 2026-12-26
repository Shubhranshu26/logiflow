import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import {
  ArrowRight,
  Eye,
  EyeOff,
  LockKeyhole,
  Mail,
  UserRound,
} from "lucide-react";
import { authApi } from "../api.js";
import AuthLayout from "./AuthLayout.jsx";

export default function Register({ onAuthenticated }) {
  const [form, setForm] = useState({ fullName: "", email: "", password: "" });
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const navigate = useNavigate();

  function updateField(event) {
    setForm({ ...form, [event.target.name]: event.target.value });
  }

  async function handleSubmit(event) {
    event.preventDefault();
    setError("");
    setLoading(true);
    try {
      const data = await authApi.register(form);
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
      title="Create an account"
      subtitle="Book a shipment and keep your tracking IDs in one place."
    >
      <form className="auth-form" onSubmit={handleSubmit}>
        <label>
          Full name
          <span className="input-shell">
            <UserRound size={18} />
            <input
              name="fullName"
              autoComplete="name"
              value={form.fullName}
              onChange={updateField}
              placeholder="Your full name"
              required
            />
          </span>
        </label>
        <label>
          Email address
          <span className="input-shell">
            <Mail size={18} />
            <input
              name="email"
              type="email"
              autoComplete="email"
              value={form.email}
              onChange={updateField}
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
              name="password"
              type={showPassword ? "text" : "password"}
              autoComplete="new-password"
              minLength="8"
              value={form.password}
              onChange={updateField}
              placeholder="At least 8 characters"
              required
            />
            <button
              type="button"
              className="password-toggle"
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
          {loading ? "Creating account…" : "Create account"}{" "}
          <ArrowRight size={19} />
        </button>
      </form>
      <p className="auth-switch">
        Already have an account? <Link to="/login">Sign in</Link>
      </p>
    </AuthLayout>
  );
}
