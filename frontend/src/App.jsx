import { lazy, Suspense, useEffect, useState } from "react";
import {
  BrowserRouter,
  Navigate,
  Route,
  Routes,
  useLocation,
} from "react-router-dom";
import { authApi } from "./api.js";
import Brand from "./components/Brand.jsx";
import Home from "./pages/Home.jsx";
import Login from "./pages/Login.jsx";
import Register from "./pages/Register.jsx";
const Dashboard = lazy(() => import("./pages/Dashboard.jsx"));
const Track = lazy(() => import("./pages/Track.jsx"));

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
  const [demoAccounts, setDemoAccounts] = useState(import.meta.env.DEV);

  useEffect(() => {
    authApi
      .health()
      .then((data) => setDemoAccounts(Boolean(data.demoAccounts)))
      .catch(() => {});
    authApi
      .currentUser()
      .then(({ user: signedInUser }) => setUser(signedInUser))
      .catch(() => setUser(null))
      .finally(() => setLoading(false));
  }, []);

  return (
    <BrowserRouter>
      <ScrollToTop />
      <Suspense
        fallback={
          <main className="loading-screen">
            <Brand />
            <div className="loading-spinner" />
            <span>Loading your workspace…</span>
          </main>
        }
      >
        {loading ? (
          <main className="loading-screen">
            <Brand />
            <div className="loading-spinner" />
            <span>Loading your workspace…</span>
          </main>
        ) : (
          <Routes>
            <Route path="/" element={<Home user={user} />} />
            <Route
              path="/track"
              element={<Track user={user} demoAccounts={demoAccounts} />}
            />
            <Route
              path="/login"
              element={
                user ? (
                  <Navigate to="/dashboard" replace />
                ) : (
                  <Login
                    onAuthenticated={setUser}
                    demoAccounts={demoAccounts}
                  />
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
      </Suspense>
    </BrowserRouter>
  );
}
