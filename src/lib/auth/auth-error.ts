/**
 * What the login and sign-up forms show when Supabase refuses (Kyle,
 * 8 December 2026). Supabase's own message is shown as before, except its
 * email rate limit on sign-up ("email rate limit exceeded"), which means
 * nothing to a buyer. Pure, so it is tested (auth-error.test.ts).
 */

export const SIGNUP_BUSY = "We are sending a lot of sign-up emails right now. Please try again in a few minutes.";

export function authErrorText(err: unknown, mode: "signin" | "signup"): string {
  const message = err instanceof Error ? err.message : String(err);
  if (mode === "signup" && /rate limit/i.test(message)) return SIGNUP_BUSY;
  return message;
}
