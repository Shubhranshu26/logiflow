import { Link } from "react-router-dom";
import { ArrowUpRight, Box } from "lucide-react";

export default function Brand({ light = false, to = "/" }) {
  return (
    <Link
      className={`brand ${light ? "brand-light" : ""}`}
      to={to}
      aria-label="LogiFlow home"
    >
      <span className="brand-mark">
        <Box size={22} strokeWidth={1.8} />
        <ArrowUpRight size={12} strokeWidth={2.5} />
      </span>
      <span>
        logi<span className="brand-accent">flow.</span>
      </span>
    </Link>
  );
}
