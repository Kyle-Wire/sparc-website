import type { Metadata } from "next";
import { Nav, Footer } from "@/components/shell/Shell";
import { PageHero, Section } from "@/components/marketing/page-shell";
import { EMAIL_PRIMARY } from "@/lib/brand";

export const metadata: Metadata = {
  title: "Stop these emails",
  robots: { index: false, follow: false },
};

type Props = { searchParams: Promise<{ u?: string; t?: string; done?: string }> };

// The unsubscribe link in lifecycle emails lands here. A button, not a GET
// that unsubscribes: mail scanners open links, and a person should choose.
export default async function UnsubscribePage({ searchParams }: Props) {
  const sp = await searchParams;
  const done = sp.done === "1";
  const action = `/api/email/unsubscribe?u=${encodeURIComponent(sp.u ?? "")}&t=${encodeURIComponent(sp.t ?? "")}`;
  return (
    <>
      <Nav />
      <main id="main">
        <PageHero
          kicker="email"
          title={done ? "Done. No more of those emails." : "Stop the follow-up emails?"}
          lead={
            done
              ? "We will not send the check-in, the referral note or the reminder before free updates end."
              : "This stops the check-in, the referral note and the reminder before your free updates end."
          }
        />
        <Section>
          <p style={{ maxWidth: 620 }}>
            You will still hear from us about your order, if we ever correct your report, and with any storm alerts you
            chose in your profile, because those are about something you bought. To stop storm alerts too, change them
            in your profile, or write to <a href={`mailto:${EMAIL_PRIMARY}`}>{EMAIL_PRIMARY}</a>.
          </p>
          {!done ? (
            <form method="post" action={action} style={{ marginTop: 20 }}>
              <button type="submit" className="btn btn-accent">
                Stop these emails
              </button>
            </form>
          ) : null}
        </Section>
      </main>
      <Footer />
    </>
  );
}
