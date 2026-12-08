# SPARC transactional emails

React Email templates for every automated email SPARC sends. Source of truth
lives in `src/emails/*.tsx`; static HTML exports live in `emails/dist/`.

## How to send from app code

```ts
import { sendEmail } from "@/lib/email";

await sendEmail({
  to: "user@example.com",
  template: "demo-request-received",
  props: { firstName: "Alex" },
});
```

The helper renders HTML + plaintext, fills in `from`, sets an
`X-Entity-Ref-ID` trace header, and returns `{ ok, id?, error? }`.

## Templates

| Template | Triggered by |
| --- | --- |
| `password-reset` | Password reset request |
| `waitlist-confirmation` | `/api/waitlist` POST success (wired) |
| `demo-request-received` | `/api/account/request-demo` POST success (wired) |

## Local preview

```bash
npm run email:dev
```

Opens the React Email preview server at <http://localhost:3001>. Hot reload on
template edits.

## Static HTML export (for the Resend dashboard)

```bash
npm run email:build
```

Writes `emails/dist/*.html` with `{{placeholder}}` tokens in place of dynamic
props. Paste any of these into the Resend dashboard if you want UI-driven
editing for marketing variants. The `{{...}}` tokens are compatible with
Resend's variable interpolation syntax.

## Adding a template

1. Create `src/emails/my-template.tsx` exporting a default React component and a
   named `subject(props?)` helper.
2. Register it in `src/lib/email.ts` (add to the `EmailTemplate` union and the
   `registry` object — TypeScript will prompt you).
3. Add a job to `scripts/render-emails.ts` if you want a static export.

## Brand tokens

Email clients don't support CSS variables, so brand colors are duplicated in
`src/emails/_components/tokens.ts`. If `src/styles/tokens.css` changes, mirror
the relevant hex values there.

## Outstanding wiring (not implemented yet)

- **`password-reset`** is not sent by anything yet: Supabase sends its own
  recovery email (`docs/auth-emails.md`).

The old product's templates (`account-confirmation`, `welcome`,
`subscription-*`) were deleted on 8 December 2026; nothing sent them.
