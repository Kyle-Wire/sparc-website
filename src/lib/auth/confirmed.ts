/**
 * The email a signed-in person has proved they own, or null.
 *
 * Anything that grants a privilege by email (HQ_EMAILS for /hq, the invite
 * list and waitlist invites for ordering, a partner's own page) must use this,
 * never user.email alone. If Supabase's "Confirm email" switch is ever off, or
 * an email change is still waiting for its confirmation, user.email can be an
 * address the person does not own (security pass, 1 December 2026, S3).
 */
export interface MaybeConfirmed {
  email?: string | null;
  email_confirmed_at?: string | null;
  new_email?: string | null;
}

export function confirmedEmail(user: MaybeConfirmed | null | undefined): string | null {
  if (!user?.email || !user.email_confirmed_at) return null;
  return user.email.trim().toLowerCase();
}
