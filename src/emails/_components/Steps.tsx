import * as React from "react";
import { Text } from "@react-email/components";
import { color, font } from "./tokens";

/** A numbered list of what happens next, as table rows so Outlook keeps the layout. */
export function Steps({ items }: { items: { label: string; what: string; done?: boolean }[] }) {
  return (
    <table role="presentation" width="100%" cellPadding={0} cellSpacing={0} style={{ borderCollapse: "collapse", margin: "4px 0 18px" }}>
      <tbody>
        {items.map((s, i) => (
          <tr key={s.label}>
            <td style={{ width: 30, verticalAlign: "top", padding: "8px 0", borderTop: `1px solid ${color.line}` }}>
              <Text style={{ margin: 0, fontFamily: font.mono, fontSize: 12, color: s.done ? color.wind : color.muted }}>
                {s.done ? "✓" : String(i + 1).padStart(2, "0")}
              </Text>
            </td>
            <td style={{ verticalAlign: "top", padding: "8px 0", borderTop: `1px solid ${color.line}` }}>
              <Text style={{ margin: 0, fontSize: 14, fontWeight: 600, color: color.ink }}>{s.label}</Text>
              <Text style={{ margin: 0, fontSize: 13, color: color.muted }}>{s.what}</Text>
            </td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}

/** A boxed date or fact the email turns on. */
export function Callout({ kicker, children, tone = "ink" }: { kicker: string; children: React.ReactNode; tone?: "ink" | "accent" }) {
  return (
    <table role="presentation" width="100%" cellPadding={0} cellSpacing={0} style={{ borderCollapse: "collapse", margin: "0 0 18px" }}>
      <tbody>
        <tr>
          <td style={{ borderLeft: `3px solid ${tone === "accent" ? color.crimson : color.ink}`, backgroundColor: color.paper, padding: "12px 16px" }}>
            <Text style={{ margin: "0 0 2px", fontFamily: font.mono, fontSize: 11, letterSpacing: "0.12em", textTransform: "uppercase", color: color.muted }}>
              {kicker}
            </Text>
            <Text style={{ margin: 0, fontSize: 16, fontWeight: 700, color: color.ink }}>{children}</Text>
          </td>
        </tr>
      </tbody>
    </table>
  );
}

export const h1: React.CSSProperties = { fontSize: 27, fontWeight: 800, letterSpacing: "-0.02em", margin: "4px 0 14px", color: color.ink };
export const p: React.CSSProperties = { margin: "0 0 14px" };
export const small: React.CSSProperties = { margin: "18px 0 0", fontSize: 13, color: color.muted };
