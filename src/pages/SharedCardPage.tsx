import { useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { Copy, Lock, Printer, ShieldCheck, TriangleAlert } from "lucide-react";
import { Logo } from "../components/Logo";
import { getSharedCard } from "../data/store";
import { LANGUAGE_BY_CODE } from "../domain/allergens";
import type { SharedCard } from "../domain/types";

export function SharedCardPage() {
  const { token } = useParams<{ token: string }>();
  const [card, setCard] = useState<SharedCard | null | undefined>(undefined);
  const [copied, setCopied] = useState(false);
  const [copying, setCopying] = useState(false);

  useEffect(() => {
    if (!token) {
      setCard(null);
      return;
    }
    let cancelled = false;
    void getSharedCard(token).then((value) => {
      if (!cancelled) setCard(value);
    }).catch(() => {
      if (!cancelled) setCard(null);
    });
    return () => {
      cancelled = true;
    };
  }, [token]);

  if (card === undefined) {
    return (
      <div className="app-shell">
        <main className="page">
          <div className="wrap" style={{ maxWidth: 640 }}>
            <div className="card card-pad">
              <div className="skeleton" style={{ height: 22, width: "55%", marginBottom: 12 }} />
              <div className="skeleton" style={{ height: 12, width: "90%", marginBottom: 8 }} />
              <div className="skeleton" style={{ height: 12, width: "84%" }} />
            </div>
          </div>
        </main>
      </div>
    );
  }

  if (card === null) {
    return (
      <div className="app-shell">
        <main className="page">
          <div className="wrap" style={{ maxWidth: 560 }}>
            <div className="card card-pad center" style={{ padding: 34 }}>
              <Logo size={44} />
              <h1 style={{ fontSize: "1.6rem", margin: "14px 0 8px" }}>This card is not available</h1>
              <p className="small muted" style={{ marginBottom: 18 }}>
                Shared cards expire after 30 days, or the link may be incomplete. Ask the person who
                sent it for a new one.
              </p>
              <Link className="btn btn-primary" to="/">
                Open AllerTable
              </Link>
            </div>
          </div>
        </main>
      </div>
    );
  }

  const meta = LANGUAGE_BY_CODE[card.language];
  const expired = card.expiresAt < Date.now();

  const copy = async () => {
    if (copying) return;
    setCopying(true);
    try {
      await navigator.clipboard.writeText([card.title, "", ...card.lines].join("\n"));
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2200);
    } catch {
      setCopied(false);
    } finally {
      setCopying(false);
    }
  };

  return (
    <div className="app-shell">
      <header className="topbar no-print">
        <div className="wrap topbar-inner">
          <Link to="/" className="brand">
            <Logo className="brand-mark" />
            <span className="brand-name">AllerTable</span>
          </Link>
          <div className="topbar-actions">
            <Link className="btn btn-outline btn-sm" to="/">
              <ShieldCheck />
              Open the app
            </Link>
          </div>
        </div>
      </header>

      <main className="page">
        <div className="wrap" style={{ maxWidth: 640 }}>
          <div className="stack">
            <div className="row-between no-print">
              <span className="chip chip-forest">
                <Lock />
                Read-only card · no account
              </span>
              <span className="tiny muted">
                Expires {new Date(card.expiresAt).toLocaleDateString()}
              </span>
            </div>

            {expired ? (
              <div className="banner banner-warn no-print">
                <TriangleAlert />
                <span>This card has expired. It is shown for reference only.</span>
              </div>
            ) : null}

            <div className="card-paper" dir={meta?.rtl ? "rtl" : "ltr"}>
              <div className="card-lang">{card.languageLabel} · AllerTable</div>
              <h2>{card.title}</h2>
              {card.lines.map((line, index) => (
                <p key={`${index}-${line.slice(0, 10)}`}>{line}</p>
              ))}
              <div className="card-english">
                <div className="card-lang" style={{ marginBottom: 6 }}>
                  Allergens
                </div>
                <p style={{ fontStyle: "italic" }}>{card.allergens.join(" · ")}</p>
              </div>
            </div>

            <div className="row wrap-row no-print">
              <button type="button" className="btn btn-primary" onClick={() => window.print()}>
                <Printer />
                Print
              </button>
              <button type="button" className="btn btn-outline" onClick={() => void copy()} disabled={copying}>
                {copying ? <span className="spinner" /> : <Copy />}
                {copied ? "Copied" : "Copy text"}
              </button>
            </div>

            <div className="safety no-print">
              <ShieldCheck />
              <span>
                This card names allergens and asks the kitchen to check sauces, stocks, fryers and
                cross-contact. It is not a guarantee of safety.
              </span>
            </div>
          </div>
        </div>
      </main>
    </div>
  );
}
