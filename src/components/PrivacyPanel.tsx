import { Check, Cpu, Lock, ShieldCheck } from "lucide-react";
import type { PrivacyReceipt, InferenceSource } from "../domain/types";
import { sourceLabel } from "../core/router";

export function PrivacyPanel({
  receipt,
  source,
  routeReason
}: {
  receipt: PrivacyReceipt;
  source: InferenceSource;
  routeReason?: string;
}) {
  const stayedLocal = receipt.sent.length === 0;

  return (
    <div className="receipt">
      <div className="receipt-head">
        <ShieldCheck />
        Privacy receipt · {sourceLabel(source)}
      </div>

      <p style={{ marginBottom: 16, fontSize: "0.9rem", color: "var(--ink-2)" }}>
        {stayedLocal
          ? "Nothing left this device for this analysis. The menu and your allergy profile stayed local."
          : `The menu was sent to the cloud model, and nothing else. ${receipt.charsSent.toLocaleString()} characters of menu text — no name, no contact details, no history.`}
      </p>

      <div className="receipt-cols">
        <div className="receipt-col">
          <h4>Left this device</h4>
          {receipt.sent.length === 0 ? (
            <ul>
              <li>
                <Lock />
                Nothing
              </li>
            </ul>
          ) : (
            <ul>
              {receipt.sent.map((item) => (
                <li key={item}>
                  <Check />
                  {item}
                </li>
              ))}
            </ul>
          )}
        </div>
        <div className="receipt-col">
          <h4>Stayed on device</h4>
          <ul>
            {receipt.stayed.map((item) => (
              <li key={item}>
                <Check />
                {item}
              </li>
            ))}
          </ul>
        </div>
      </div>

      {routeReason ? (
        <>
          <hr className="divider" />
          <div className="row" style={{ alignItems: "flex-start", gap: 9 }}>
            <Cpu size={15} style={{ marginTop: 3, flexShrink: 0, color: "var(--forest-600)" }} />
            <p className="tiny muted" style={{ lineHeight: 1.55 }}>
              <strong style={{ color: "var(--ink-2)" }}>Why this path: </strong>
              {routeReason}
            </p>
          </div>
        </>
      ) : null}
    </div>
  );
}
