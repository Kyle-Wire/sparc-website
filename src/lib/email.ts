// Centralized transactional email sender. Wraps Resend, renders React Email
// templates to HTML + plaintext, and exposes a typed `sendEmail` API.
//
// Usage:
//   await sendEmail({
//     to: "user@example.com",
//     template: "welcome",
//     props: { firstName: "Alex" },
//   });

import { Resend } from "resend";
import { render } from "@react-email/render";
import * as React from "react";
import { randomUUID } from "node:crypto";

import AccountConfirmation, {
  subject as accountConfirmationSubject,
  type AccountConfirmationProps,
} from "@/emails/account-confirmation";
import Welcome, {
  subject as welcomeSubject,
  type WelcomeProps,
} from "@/emails/welcome";
import PasswordReset, {
  subject as passwordResetSubject,
  type PasswordResetProps,
} from "@/emails/password-reset";
import SubscriptionReceipt, {
  subject as subscriptionReceiptSubject,
  type SubscriptionReceiptProps,
} from "@/emails/subscription-receipt";
import SubscriptionRenewing, {
  subject as subscriptionRenewingSubject,
  type SubscriptionRenewingProps,
} from "@/emails/subscription-renewing";
import SubscriptionCanceled, {
  subject as subscriptionCanceledSubject,
  type SubscriptionCanceledProps,
} from "@/emails/subscription-canceled";
import WaitlistConfirmation, {
  subject as waitlistConfirmationSubject,
  type WaitlistConfirmationProps,
} from "@/emails/waitlist-confirmation";
import ReportOrderReceived, {
  subject as reportOrderReceivedSubject,
  type ReportOrderReceivedProps,
} from "@/emails/report-order-received";
import ReportFeedback, {
  subject as reportFeedbackSubject,
  type ReportFeedbackProps,
} from "@/emails/report-feedback";
import ReportDelivered, {
  subject as reportDeliveredSubject,
  type ReportDeliveredProps,
} from "@/emails/report-delivered";
import ReportUpdated, {
  subject as reportUpdatedSubject,
  type ReportUpdatedProps,
} from "@/emails/report-updated";
import ReportRefunded, {
  subject as reportRefundedSubject,
  type ReportRefundedProps,
} from "@/emails/report-refunded";
import ReportPaymentNeeded, {
  subject as reportPaymentNeededSubject,
  type ReportPaymentNeededProps,
} from "@/emails/report-payment-needed";
import ReportWaitlistJoined, {
  subject as reportWaitlistJoinedSubject,
  type ReportWaitlistJoinedProps,
} from "@/emails/report-waitlist-joined";
import ReportWaitlistInvite, {
  subject as reportWaitlistInviteSubject,
  type ReportWaitlistInviteProps,
} from "@/emails/report-waitlist-invite";
import CoverageCheck, {
  subject as coverageCheckSubject,
  type CoverageCheckProps,
} from "@/emails/coverage-check";
import CoverageNow, {
  subject as coverageNowSubject,
  type CoverageNowProps,
} from "@/emails/coverage-now";
import ReportInProgress, {
  subject as reportInProgressSubject,
  type ReportInProgressProps,
} from "@/emails/report-in-progress";
import ReportRunningLate, {
  subject as reportRunningLateSubject,
  type ReportRunningLateProps,
} from "@/emails/report-running-late";
import ReportCheckin, {
  subject as reportCheckinSubject,
  type ReportCheckinProps,
} from "@/emails/report-checkin";
import ReportReferral, {
  subject as reportReferralSubject,
  type ReportReferralProps,
} from "@/emails/report-referral";
import ReportUpdatesEnding, {
  subject as reportUpdatesEndingSubject,
  type ReportUpdatesEndingProps,
} from "@/emails/report-updates-ending";
import ReportStormAlert, {
  subject as reportStormAlertSubject,
  type ReportStormAlertProps,
} from "@/emails/report-storm-alert";
import DemoRequestReceived, {
  subject as demoRequestReceivedSubject,
  type DemoRequestReceivedProps,
} from "@/emails/demo-request-received";

export type EmailTemplate =
  | { template: "account-confirmation"; props: AccountConfirmationProps }
  | { template: "welcome"; props: WelcomeProps }
  | { template: "password-reset"; props: PasswordResetProps }
  | { template: "subscription-receipt"; props: SubscriptionReceiptProps }
  | { template: "subscription-renewing"; props: SubscriptionRenewingProps }
  | { template: "subscription-canceled"; props: SubscriptionCanceledProps }
  | { template: "waitlist-confirmation"; props: WaitlistConfirmationProps }
  | { template: "demo-request-received"; props: DemoRequestReceivedProps }
  | { template: "report-order-received"; props: ReportOrderReceivedProps }
  | { template: "report-delivered"; props: ReportDeliveredProps }
  | { template: "report-payment-needed"; props: ReportPaymentNeededProps }
  | { template: "report-refunded"; props: ReportRefundedProps }
  | { template: "report-feedback"; props: ReportFeedbackProps }
  | { template: "report-updated"; props: ReportUpdatedProps }
  | { template: "report-waitlist-joined"; props: ReportWaitlistJoinedProps }
  | { template: "report-waitlist-invite"; props: ReportWaitlistInviteProps }
  | { template: "coverage-check"; props: CoverageCheckProps }
  | { template: "coverage-now"; props: CoverageNowProps }
  | { template: "report-in-progress"; props: ReportInProgressProps }
  | { template: "report-running-late"; props: ReportRunningLateProps }
  | { template: "report-checkin"; props: ReportCheckinProps }
  | { template: "report-referral"; props: ReportReferralProps }
  | { template: "report-updates-ending"; props: ReportUpdatesEndingProps }
  | { template: "report-storm-alert"; props: ReportStormAlertProps };

type Registry = {
  [K in EmailTemplate as K["template"]]: {
    Component: React.ComponentType<K["props"]>;
    subject: (props?: K["props"]) => string;
  };
};

const registry: Registry = {
  "account-confirmation": {
    Component: AccountConfirmation,
    subject: accountConfirmationSubject,
  },
  welcome: { Component: Welcome, subject: welcomeSubject },
  "password-reset": {
    Component: PasswordReset,
    subject: passwordResetSubject,
  },
  "subscription-receipt": {
    Component: SubscriptionReceipt,
    subject: subscriptionReceiptSubject,
  },
  "subscription-renewing": {
    Component: SubscriptionRenewing,
    subject: subscriptionRenewingSubject,
  },
  "subscription-canceled": {
    Component: SubscriptionCanceled,
    subject: subscriptionCanceledSubject,
  },
  "waitlist-confirmation": {
    Component: WaitlistConfirmation,
    subject: waitlistConfirmationSubject,
  },
  "demo-request-received": {
    Component: DemoRequestReceived,
    subject: demoRequestReceivedSubject,
  },
  "report-order-received": {
    Component: ReportOrderReceived,
    subject: reportOrderReceivedSubject,
  },
  "report-delivered": {
    Component: ReportDelivered,
    subject: reportDeliveredSubject,
  },
  "report-payment-needed": {
    Component: ReportPaymentNeeded,
    subject: reportPaymentNeededSubject,
  },
  "report-refunded": {
    Component: ReportRefunded,
    subject: reportRefundedSubject,
  },
  "report-feedback": {
    Component: ReportFeedback,
    subject: reportFeedbackSubject,
  },
  "report-updated": {
    Component: ReportUpdated,
    subject: reportUpdatedSubject,
  },
  "report-waitlist-joined": {
    Component: ReportWaitlistJoined,
    subject: reportWaitlistJoinedSubject,
  },
  "report-waitlist-invite": {
    Component: ReportWaitlistInvite,
    subject: reportWaitlistInviteSubject,
  },
  "coverage-check": {
    Component: CoverageCheck,
    subject: coverageCheckSubject,
  },
  "coverage-now": {
    Component: CoverageNow,
    subject: coverageNowSubject,
  },
  "report-in-progress": {
    Component: ReportInProgress,
    subject: reportInProgressSubject,
  },
  "report-running-late": {
    Component: ReportRunningLate,
    subject: reportRunningLateSubject,
  },
  "report-checkin": {
    Component: ReportCheckin,
    subject: reportCheckinSubject,
  },
  "report-referral": {
    Component: ReportReferral,
    subject: reportReferralSubject,
  },
  "report-updates-ending": {
    Component: ReportUpdatesEnding,
    subject: reportUpdatesEndingSubject,
  },
  "report-storm-alert": {
    Component: ReportStormAlert,
    subject: reportStormAlertSubject,
  },
};

export interface SendEmailBase {
  to: string | string[];
  replyTo?: string;
  /** Optional override for the auto-generated subject. */
  subject?: string;
  /** Idempotency / trace id. Auto-generated if omitted. */
  refId?: string;
  /**
   * A one-click unsubscribe URL (RFC 8058). Sets List-Unsubscribe and
   * List-Unsubscribe-Post so mail apps show their own unsubscribe button.
   */
  unsubscribeUrl?: string;
}

export type SendEmailArgs = SendEmailBase & EmailTemplate;

export interface SendEmailResult {
  ok: boolean;
  id?: string;
  error?: string;
}

const FROM_DEFAULT = "SPARC Labs <onboarding@resend.dev>";

/** Subject, HTML and plain text for a template, without sending: the sender's dry run and the previews use it. */
export async function renderEmail(args: EmailTemplate): Promise<{ subject: string; html: string; text: string }> {
  const entry = registry[args.template];
  if (!entry) throw new Error(`unknown template: ${args.template}`);
  const Component = entry.Component as React.ComponentType<unknown>;
  const element = React.createElement(Component, args.props as unknown as object);
  const [html, text] = await Promise.all([render(element), render(element, { plainText: true })]);
  return { subject: entry.subject(args.props as never), html, text };
}

export async function sendEmail(args: SendEmailArgs): Promise<SendEmailResult> {
  const apiKey = process.env.RESEND_API_KEY;
  if (!apiKey) {
    return { ok: false, error: "RESEND_API_KEY not set" };
  }
  const from = process.env.RESEND_FROM ?? FROM_DEFAULT;

  const entry = registry[args.template];
  if (!entry) {
    return { ok: false, error: `unknown template: ${args.template}` };
  }

  // The discriminated union guarantees `args.props` matches `entry.Component`,
  // but TypeScript can't narrow through the registry index. Cast is safe.
  const Component = entry.Component as React.ComponentType<unknown>;
  const element = React.createElement(Component, args.props as unknown as object);

  const [html, text] = await Promise.all([
    render(element),
    render(element, { plainText: true }),
  ]);

  const subject =
    args.subject ?? entry.subject(args.props as never);
  const refId = args.refId ?? randomUUID();

  const resend = new Resend(apiKey);
  const result = await resend.emails.send({
    from,
    to: args.to,
    replyTo: args.replyTo,
    subject,
    html,
    text,
    headers: {
      "X-Entity-Ref-ID": refId,
      ...(args.unsubscribeUrl
        ? { "List-Unsubscribe": `<${args.unsubscribeUrl}>`, "List-Unsubscribe-Post": "List-Unsubscribe=One-Click" }
        : {}),
    },
  });

  if (result.error) {
    return { ok: false, error: result.error.message ?? "send failed" };
  }
  return { ok: true, id: result.data?.id };
}
