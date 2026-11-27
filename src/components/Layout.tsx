import type { ComponentType, SVGProps } from "react";
import {
  Bookmark,
  Cloud,
  Cpu,
  Database,
  FlaskConical,
  Plane,
  ScanLine,
  Settings,
  ShieldCheck,
  UserRound
} from "lucide-react";
import { NavLink, Outlet, useLocation } from "react-router-dom";
import { useEffect } from "react";
import { Logo } from "./Logo";
import { useApp } from "../state/AppProvider";
import { sourceLabel } from "../core/router";
import type { InferenceSource } from "../domain/types";

type Icon = ComponentType<SVGProps<SVGSVGElement>>;

interface NavItem {
  to: string;
  label: string;
  icon: Icon;
}

const NAV: NavItem[] = [
  { to: "/", label: "Home", icon: ShieldCheck },
  { to: "/scan", label: "Scan", icon: ScanLine },
  { to: "/trip", label: "Trip", icon: Plane },
  { to: "/saved", label: "Saved", icon: Bookmark },
  { to: "/profile", label: "You", icon: UserRound }
];

const SOURCE_ICONS: Record<InferenceSource, Icon> = {
  ON_DEVICE: Cpu,
  IN_CLOUD: Cloud,
  DEMO: FlaskConical,
  RULES: Database
};

export function SourceChip({ source, suffix }: { source: InferenceSource; suffix?: string }) {
  const Icon = SOURCE_ICONS[source];
  return (
    <span className={`chip ${source === "ON_DEVICE" ? "chip-forest" : "chip-quiet"}`}>
      <Icon />
      <span>
        {sourceLabel(source)}
        {suffix ? ` · ${suffix}` : ""}
      </span>
    </span>
  );
}

export function Layout() {
  const { live, device, online, toast, dismissToast, config } = useApp();
  const location = useLocation();

  useEffect(() => {
    window.scrollTo({ top: 0, behavior: "instant" as ScrollBehavior });
  }, [location.pathname]);

  const deviceLabel = !live
    ? "Demo engine"
    : device === "available"
      ? "On-device ready"
      : device === "downloadable" || device === "downloading"
        ? "Device model available"
        : device === "unavailable"
          ? "Cloud only"
          : "Checking device";

  return (
    <div className="app-shell">
      <header className="topbar">
        <div className="wrap topbar-inner">
          <NavLink to="/" className="brand" aria-label="AllerTable home">
            <Logo className="brand-mark" />
            <span className="brand-name">AllerTable</span>
          </NavLink>

          <nav className="topnav" aria-label="Main">
            {NAV.map((item) => (
              <NavLink key={item.to} to={item.to} end={item.to === "/"}>
                <item.icon />
                {item.label}
              </NavLink>
            ))}
          </nav>

          <div className="topbar-actions">
            {online ? null : (
              <span className="chip chip-saffron" title="You are offline. AllerTable uses the on-device model and local rules.">
                <Cloud />
                Offline
              </span>
            )}
            <span
              className={`chip ${live && device === "available" ? "chip-forest" : "chip-quiet"} no-print`}
              title="Where menu analysis runs"
            >
              <Cpu />
              {deviceLabel}
            </span>
            <NavLink to="/settings" className="icon-btn" aria-label="Settings">
              <Settings />
            </NavLink>
          </div>
        </div>
      </header>

      {live ? null : (
        <div className="demo-strip no-print">
          <div className="wrap">
            <FlaskConical />
            <span>
              {config.demoBanner
                ? "Demo mode: the built-in deterministic engine is answering. No network calls are made."
                : "Demo mode."}
            </span>
            <NavLink to="/settings">Connect Firebase →</NavLink>
          </div>
        </div>
      )}

      <main className="page">
        <div className="wrap">
          <Outlet />
        </div>
      </main>

      <nav className="tabbar" aria-label="Main">
        {NAV.map((item) => (
          <NavLink key={item.to} to={item.to} end={item.to === "/"}>
            <item.icon />
            <span>{item.label}</span>
          </NavLink>
        ))}
      </nav>

      {toast ? (
        <button
          type="button"
          className="toast no-print"
          data-tone={toast.tone}
          onClick={dismissToast}
          aria-live="polite"
        >
          {toast.message}
        </button>
      ) : null}
    </div>
  );
}
