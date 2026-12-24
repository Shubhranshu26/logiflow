import { useEffect, useState } from "react";
import {
  BrowserRouter,
  Navigate,
  Route,
  Routes,
  useLocation,
} from "react-router-dom";
import { authApi } from "./api.js";
import Brand from "./components/Brand.jsx";
import Dashboard from "./pages/Dashboard.jsx";
import Home from "./pages/Home.jsx";
import Login from "./pages/Login.jsx";
import Register from "./pages/Register.jsx";
import Track from "./pages/Track.jsx";

function ScrollToTop() {
  const { pathname, hash } = useLocation();
  useEffect(() => {
    if (!hash) window.scrollTo({ top: 0, behavior: "instant" });
  }, [pathname, hash]);
  return null;
}

export default function App() {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    authApi
      .currentUser()
      .then(({ user: signedInUser }) => setUser(signedInUser))
      .catch(() => setUser(null))
      .finally(() => setLoading(false));
  }, []);

  return (
    <BrowserRouter>
      <ScrollToTop />
      {loading ? (
        <main className="loading-screen">
          <Brand />
          <div className="loading-spinner" />
          <span>Loading your workspace…</span>
        </main>
      ) : (
        <Routes>
          <Route path="/" element={<Home user={user} />} />
          <Route path="/track" element={<Track user={user} />} />
          <Route
            path="/login"
            element={
              user ? (
                <Navigate to="/dashboard" replace />
              ) : (
                <Login onAuthenticated={setUser} />
              )
            }
          />
          <Route
            path="/register"
            element={
              user ? (
                <Navigate to="/dashboard" replace />
              ) : (
                <Register onAuthenticated={setUser} />
              )
            }
          />
          <Route
            path="/dashboard/*"
            element={
              user ? (
                <Dashboard
                  key={user.id}
                  user={user}
                  onLogout={() => setUser(null)}
                />
              ) : (
                <Navigate to="/login" replace />
              )
            }
          />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      )}
    </BrowserRouter>
  );
}
