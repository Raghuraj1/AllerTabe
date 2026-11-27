import { Link, Route, Routes, useLocation } from "react-router-dom";
import { Layout } from "./components/Layout";
import { Onboarding } from "./components/Onboarding";
import { Dashboard } from "./pages/Dashboard";
import { HowItWorks } from "./pages/HowItWorks";
import { ProfilePage } from "./pages/Profile";
import { ResultPage } from "./pages/ResultPage";
import { SavedPage } from "./pages/Saved";
import { Scan } from "./pages/Scan";
import { SettingsPage } from "./pages/Settings";
import { SharedCardPage } from "./pages/SharedCardPage";
import { TripPage } from "./pages/Trip";
import { WaiterCardPage } from "./pages/WaiterCard";
import { useApp } from "./state/AppProvider";

function NotFound() {
  return (
    <div className="card card-pad" style={{ maxWidth: 520, margin: "10vh auto", textAlign: "center" }}>
      <h1 style={{ fontSize: "2rem", marginBottom: 8 }}>That table is not set</h1>
      <p className="small muted" style={{ marginBottom: 18 }}>
        The page you followed does not exist. Start from the menu scanner.
      </p>
      <Link className="btn btn-primary" to="/">
        Back to AllerTable
      </Link>
    </div>
  );
}

export default function App() {
  const { profile, hydrated } = useApp();
  const location = useLocation();
  // A shared card is a public read-only view for someone else's phone. Do not
  // cover it with this device's first-run onboarding.
  const isSharedCard = /^\/card\/[^/]+/.test(location.pathname);

  return (
    <>
      <Routes>
        <Route element={<Layout />}>
          <Route index element={<Dashboard />} />
          <Route path="scan" element={<Scan />} />
          <Route path="result/:id" element={<ResultPage />} />
          <Route path="card" element={<WaiterCardPage />} />
          <Route path="trip" element={<TripPage />} />
          <Route path="saved" element={<SavedPage />} />
          <Route path="profile" element={<ProfilePage />} />
          <Route path="settings" element={<SettingsPage />} />
          <Route path="how-it-works" element={<HowItWorks />} />
          <Route path="*" element={<NotFound />} />
        </Route>
        <Route path="/card/:token" element={<SharedCardPage />} />
      </Routes>

      {hydrated && !isSharedCard && !profile.onboardingComplete ? <Onboarding /> : null}
    </>
  );
}
