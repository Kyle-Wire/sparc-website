/** Example links for the public demo (/example/account?view=share). Made up; no real person or house. */
import type { ShareRow } from "./shares";

const days = (now: Date, d: number) => new Date(now.getTime() + d * 86_400_000).toISOString();

export function SAMPLE_SHARES(now: Date): ShareRow[] {
  const base = { order_id: "00000000-0000-4000-8000-000000000000", note: null } as const;
  return [
    { ...base, id: "00000000-0000-4000-8000-000000000001", audience: "partner", recipient: "Sam", show_house: true, allow_full: true, expires_at: days(now, 30), revoked_at: null, created_at: days(now, 0), view_count: 0, last_viewed_at: null },
    { ...base, id: "00000000-0000-4000-8000-000000000002", audience: "agent", recipient: "Dana", show_house: true, allow_full: false, expires_at: days(now, 27), revoked_at: null, created_at: days(now, -3), view_count: 2, last_viewed_at: days(now, -1) },
    { ...base, id: "00000000-0000-4000-8000-000000000003", audience: "insurer", recipient: null, show_house: true, allow_full: true, expires_at: days(now, 85), revoked_at: null, created_at: days(now, -5), view_count: 1, last_viewed_at: days(now, -4) },
    { ...base, id: "00000000-0000-4000-8000-000000000004", audience: "contractor", recipient: "Lee", show_house: false, allow_full: false, expires_at: days(now, 2), revoked_at: days(now, -2), created_at: days(now, -5), view_count: 3, last_viewed_at: days(now, -2) },
  ];
}
