import { FIELD_STATION_MONTH, FIELD_STATION_YEAR, type LegalContext } from "./context";
import { LIABILITY_CAP } from "./terms";

// The key points /terms shows, in plain words. Each card links to the section
// of the long form it summarizes; the long forms govern (the page says so).

export interface KeyPoint {
  id: string;
  title: string;
  points: string[];
  /** The long-form section this card summarizes. */
  more: { label: string; href: string };
}

export function keyPoints(c: LegalContext): KeyPoint[] {
  return [
    {
      id: "what-it-is",
      title: "What a report is, and is not",
      points: [
        "Environmental screening from our own models and open public data: how water, heat, ground and wind behave around one home.",
        "Nobody visits the house. It is not a home inspection, engineering, geology, a survey, an appraisal or a design.",
        "No one signs it as a licensed professional. Get a home inspection too.",
      ],
      more: { label: "Terms, section 5", href: "/terms/full#screening" },
    },
    {
      id: "paying",
      title: "Paying for a report",
      points: [
        `${c.price} for one property, plus any sales tax.`,
        "You save a card when you order. We charge it once, when the report is ready. Nothing renews.",
        `Delivered in your account within ${c.days} working days. If we are late, cancel and pay nothing.`,
        "Cancel free at any time before delivery.",
      ],
      more: { label: "Purchase Agreement, sections 6 to 8", href: "/terms/report#price" },
    },
    {
      id: "refunds",
      title: "Your money back",
      points: [
        "A full refund if the report is materially wrong about what it describes.",
        "If we are unsure whether it is, you get the refund.",
        "Email us. A person answers in 2 working days, and we decide within 5.",
      ],
      more: { label: "Refund and Correction Policy", href: "/refunds" },
    },
    {
      id: "corrections",
      title: "Corrections and updates",
      points: [
        "Mistakes are corrected free, for as long as we are in business.",
        "For 12 months, a new version free whenever a model change, a new test or a new hazard changes a finding.",
        "Every version is numbered and stays in your account. Nothing changes silently.",
      ],
      more: { label: "Purchase Agreement, section 10", href: "/terms/report#updates" },
    },
    {
      id: "sharing",
      title: "Sharing your report",
      points: [
        "Yours to keep, print and show to your agent, inspector and family.",
        "Made for your own decision: a lender, insurer, seller or later buyer may read it but may not rely on it.",
        "Please don't resell it or post it publicly.",
      ],
      more: { label: "Purchase Agreement, section 11", href: "/terms/report#sharing" },
    },
    {
      id: "storm-ahead",
      title: "Field Station",
      points: [
        `Free for the first 3 months with a report. After that ${FIELD_STATION_MONTH} a month or ${FIELD_STATION_YEAR} a year, only if you choose a plan. The free months never turn into a charge on their own, and you can cancel a plan in one click.`,
        "The home hub after your report: it watches storms and flooding, heat, winter weather, wildfire and ground movement around your home.",
        "Extra information, not an emergency alert. It can miss an event or be late. Official warnings and evacuation orders always come first, in their own words.",
      ],
      more: { label: "Terms, section 4A", href: "/terms/full#storm-ahead" },
    },
    {
      id: "what-if",
      title: "What If, the sketch tool",
      points: [
        "A way to compare ideas like a rain garden on a model of the lot.",
        "A sketch, not a design or a plan. Have a licensed professional design anything you build, and call 811 before digging.",
      ],
      more: { label: "Terms, section 4B", href: "/terms/full#what-if" },
    },
    {
      id: "limits",
      title: "Limits",
      points: [
        `Our total liability is capped at ${LIABILITY_CAP}, or what you paid if that is more. Your refund comes on top.`,
        "We are not liable for a lost purchase, a change in price or work done on a home.",
        "The cap never covers fraud, deliberate wrongdoing, gross negligence or injury, or rights the law won't let us limit.",
      ],
      more: { label: "Terms, sections 9 and 10", href: "/terms/full#liability" },
    },
    {
      id: "disputes",
      title: "If something goes wrong",
      points: [
        `Write to ${c.email} first. Most problems end with a correction or a refund.`,
        "Pennsylvania law, Philadelphia courts, or small claims. No forced arbitration, and you keep your right to a jury and to join a class action.",
      ],
      more: { label: "Terms, section 11", href: "/terms/full#disputes" },
    },
    {
      id: "privacy",
      title: "Your information",
      points: [
        "An address you look up is not kept. The address you order for is kept with your order, seen only by you and the person making the report.",
        "No ad trackers. We never sell your information or publish your report.",
      ],
      more: { label: "Privacy", href: "/privacy" },
    },
  ];
}
