import { Link } from "react-router-dom";
import Brand from "./Brand.jsx";

export default function PublicNav({ user }) {
  return (
    <header className="site-bar">
      <Brand />
      <nav aria-label="Main navigation">
        <Link to="/track">Track a parcel</Link>
        <Link className="site-action" to={user ? "/dashboard" : "/login"}>
          {user ? "My workspace" : "Sign in"}
        </Link>
      </nav>
    </header>
  );
}
