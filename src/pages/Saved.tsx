import { useState } from "react";
import { Link } from "react-router-dom";
import { Bookmark, ScanLine, Trash2 } from "lucide-react";
import { RiskBadge } from "../components/badges";
import { CUISINE_BY_ID } from "../domain/cuisines";
import { relativeTime } from "../lib/format";
import { useApp } from "../state/AppProvider";

export function SavedPage() {
  const { saved, removeSaved } = useApp();
  const [removingId, setRemovingId] = useState<string | null>(null);

  return (
    <div className="stack" style={{ gap: 22 }}>
      <header className="page-head">
        <div>
          <div className="eyebrow">Saved dishes</div>
          <h1>Your safe-order shortlist.</h1>
          <p className="lede small" style={{ marginTop: 8 }}>
            Dishes you want to remember, with the risk they carried when you read the menu. Confirm
            again at the table — recipes change.
          </p>
        </div>
        <Link className="btn btn-primary btn-sm" to="/scan">
          <ScanLine />
          Read a menu
        </Link>
      </header>

      {saved.length === 0 ? (
        <div className="card card-pad">
          <div className="empty">
            <Bookmark />
            <h3>Nothing saved yet</h3>
            <p className="small">
              Open a menu reading and tap “Save this dish” on anything you would order again.
            </p>
            <Link className="btn btn-primary btn-sm" style={{ marginTop: 14 }} to="/scan?sample=tokyo">
              Try the Tokyo menu
            </Link>
          </div>
        </div>
      ) : (
        <div className="card card-pad">
          {saved.map((dish) => (
            <div key={dish.id} className="list-row">
              <span className="thumb">
                <Bookmark />
              </span>
              <span className="list-row-main">
                <span className="list-row-title" style={{ display: "block" }}>
                  {dish.name}
                </span>
                <span className="list-row-sub">
                  {CUISINE_BY_ID[dish.cuisine]?.label ?? dish.cuisine}
                  {dish.restaurant ? ` · ${dish.restaurant}` : ""} · saved {relativeTime(dish.createdAt)}
                </span>
                {dish.notes ? (
                  <span className="tiny muted" style={{ display: "block", marginTop: 3 }}>
                    {dish.notes}
                  </span>
                ) : null}
              </span>
              <RiskBadge risk={dish.risk} />
              <button
                type="button"
                className="icon-btn"
                aria-label={`Remove ${dish.name}`}
                disabled={removingId === dish.id}
                onClick={() => {
                  setRemovingId(dish.id);
                  void removeSaved(dish.id).finally(() => setRemovingId(null));
                }}
              >
                {removingId === dish.id ? <span className="spinner" /> : <Trash2 />}
              </button>
            </div>
          ))}
        </div>
      )}

      <div className="safety">
        <Bookmark />
        <span>
          Saved dishes are stored locally, and synced to your account only if you sign in. They never
          include the menu photos you scanned.
        </span>
      </div>
    </div>
  );
}
