import type { Route } from "next";

/**
 * Pages for the groups beyond home buyers (thread "Plan go-to-market for new
 * audiences", 30 Nov 2026; plan in project files gtm/ and the library). Kyle
 * asked to open the product to current owners first, then small landlords,
 * contractors and community groups. Same report, same price, same limits: these
 * pages only say why each group would want it and what we will not do for them.
 *
 * Checked against the legal research (project files legal/research2):
 * - no price or volume discount here; any portfolio price is a public table
 *   open to anyone (C2 P6) and waits on Kyle;
 * - we never name or recommend a contractor and sell no leads (C2 Q6 and the
 *   referral rule in docs/partners.md); the report is not a drainage design
 *   (A2 Q24, Pennsylvania landscape architecture law);
 * - a group contract waits on the attorney (D2 Q27), so communities get talks
 *   and a conversation, not a plan to buy;
 * - an owner who plans to sell is told that what they learn they may have to
 *   disclose (C2 Q5);
 * - the words follow docs/copy/VOICE.md (no score, no "safe", no "predict").
 * Every page carries the model limit beside its claims (ModelLimit, Q11).
 */

export type AudienceSlug = "homeowners" | "landlords" | "contractors" | "communities";

export interface Cell {
  t: string;
  b: string;
  href?: Route;
  link?: string;
}

export interface Audience {
  slug: AudienceSlug;
  /** Short name for the hub and the footer. */
  name: string;
  /** Kicker over the title. */
  kicker: string;
  title: string;
  lead: string;
  description: string;
  accent: string;
  /** The moments people in this group come to us. */
  momentsTitle: string;
  moments: Cell[];
  /** What the report shows them. */
  getsTitle: string;
  gets: Cell[];
  /** What we will not do, said plainly. */
  never: string[];
  /** aPortfolio replaces a when the several-homes price is on (portfolioEnabled()); {price} and {portfolio} are filled from the catalog. */
  faq: { q: string; a: string; aPortfolio?: string }[];
  /** The main call to action. */
  cta: { label: string; href?: Route; mail?: string };
}

const SAMPLE: Cell = {
  t: "See before you buy",
  b: "Two sample reports on real Philadelphia blocks, every page, in English and Spanish.",
  href: "/report/sample",
  link: "Open the samples",
};

export const AUDIENCES: Audience[] = [
  {
    slug: "homeowners",
    name: "Homeowners",
    kicker: "for people who already own the house",
    title: "You live there. Know what the block does in a storm.",
    lead:
      "Most people learn how their street handles water, heat and wind one bad night at a time. The report shows it in one go: the storms we model, where the water runs and stands, how hot the street gets on a summer night, whether the ground moves, and the wind on your walls. Then Field Station keeps watch for the next one.",
    description:
      "For homeowners: a plain-words report on how your block handles storms, heat, wind and ground movement, then Field Station and a living home record for as long as you live there.",
    accent: "var(--flood)",
    momentsTitle: "When owners come to us",
    moments: [
      {
        t: "After a close call",
        b: "Water stopped at the step, or the neighbour's basement took it. The report shows how the block behaved in that kind of storm, and in bigger ones.",
      },
      {
        t: "When the insurance letter changes",
        b: "A new premium or a new flood zone raises the question of what is really going on around the house. The report shows the street, not just the letter. It is not a quote and does not set a premium.",
      },
      {
        t: "Before you spend on the house",
        b: "A regrade, a French drain, a new patio, a tree. Your home's playground shows which projects our models can test, and the next run shows what yours changed.",
        href: "/example",
        link: "See the example home",
      },
      {
        t: "When a storm is on its way",
        b: "Field Station reads the official forecasts and runs your house's own models when one puts a storm on course for you. The first 3 months are free with the report.",
        href: "/field-station",
        link: "How Field Station works",
      },
    ],
    getsTitle: "A report now, a record for as long as you live there",
    gets: [
      {
        t: "The house report",
        b: "Flood, heat, ground and wind around your house, each with its range, its source and what it cannot tell you. Read by a person before it is sent.",
      },
      {
        t: "Your home page",
        b: "Live official alerts, nearby gauges and the house's findings in one place. What you build on the house goes into its record and into the next run.",
      },
      {
        t: "Updates and corrections",
        b: "Fixes are free for as long as the report exists. Twelve months of updates come with it, and 3 months of Field Station, which you can keep after that if you choose.",
      },
      SAMPLE,
    ],
    never: [
      "Tell you the house is safe, or that it will flood",
      "Give you a single score or a grade",
      "Sell your address or your report, or show your house on anyone's map",
      "Replace a home inspection, an elevation certificate or an insurance quote",
    ],
    faq: [
      {
        q: "I am not buying anything. Is the report still for me?",
        a: "Yes. It is the same report a buyer gets, about the same block. The order form asks for an inspection deadline only if you have one. Leave it blank.",
      },
      {
        q: "Will it change my insurance?",
        a: "No. Nobody sees your report unless you share it, and we never send it to an insurer. It does not set or forecast a premium. Some owners use it to ask better questions of their agent.",
      },
      {
        q: "I might sell in a year or two. Should I order now?",
        a: "That is your call, and worth a word with your agent or attorney first. What you learn about recorded facts, such as a past flood or a flood zone, you may need to disclose when you sell. The modelled findings are estimates, and we say so on every page.",
      },
      {
        q: "What happens after the free months?",
        a: "Nothing turns into a charge on its own. Field Station continues for $10 a month or $96 a year only if you choose a plan, and you can cancel it in one click.",
      },
    ],
    cta: { label: "Check your address", href: "/check" },
  },
  {
    slug: "landlords",
    name: "Landlords",
    kicker: "for owners of two to twenty homes",
    title: "Know which of your homes the street floods first.",
    lead:
      "When you own several homes, the questions are which one, and where to spend first. Each report reads one house's block: where storm water runs and stands, how hot the street runs on a summer night, whether the ground moves, and the wind on the walls. Put them side by side and the order of work gets easier.",
    description:
      "For small landlords and investors: a plain-words report on each home's block (flood, heat, ground, wind), side by side, so you know where to spend first.",
    accent: "var(--amber-ink)",
    momentsTitle: "When landlords come to us",
    moments: [
      {
        t: "Before buying the next one",
        b: "A report inside the inspection window, so the block is part of the price you offer. The order form asks for the deadline and says plainly if we cannot make it.",
      },
      {
        t: "Planning the year's work",
        b: "Which basement takes water first in the storms we model, which roof faces the strongest winter wind, which yard needs shade. Reports side by side make the list.",
      },
      {
        t: "After a storm",
        b: "One home took water and another did not. The models show why, so the fix goes where it does the most.",
      },
      {
        t: "Talking to tenants",
        b: "A plain account of what the street does in a storm or a heat wave, written for adults, helps when a tenant asks.",
      },
    ],
    getsTitle: "One report per home, and one place to see them",
    gets: [
      {
        t: "Each home, its own report",
        b: "Every house is modelled on its own block with its own facts. Homes on the same block share their model runs, which keeps them consistent.",
      },
      {
        t: "Your homes in one account",
        b: "Every house you order sits in your account, each with its findings, its alerts and its record.",
        href: "/example/account",
        link: "See the example account",
      },
      {
        t: "Field Station for each one",
        b: "When a forecast puts a storm on course for any of your homes, that home's models run on it.",
        href: "/field-station",
        link: "How Field Station works",
      },
      SAMPLE,
    ],
    never: [
      "Rate tenants, neighbourhoods or people. The report is about places, never about who lives there",
      "Give a single score you could rank homes by",
      "Measure inside the house: heat findings are outdoor comfort (PET) and air temperature on the street, never indoor temperature",
      "Sell your addresses or list your homes anywhere",
    ],
    faq: [
      {
        q: "Is there a price for several homes?",
        a: "Not yet. Today every report is the same public price. If you plan to order three or more, write to us first and we will schedule them together, so homes on one block run as one batch.",
        aPortfolio:
          "Yes, and it is the same for everyone: order three or more homes together and each costs {portfolio} instead of {price}. It is on the pricing page, there is nothing to negotiate, and nobody is paid for sending you. Write to us with the addresses and we schedule them as one batch.",
      },
      {
        q: "Can I share a report with a tenant or a contractor?",
        a: "Yes. You can send a view-only link to the report or its one-page summary, choose whether it shows the address, and turn it off at any time.",
      },
      {
        q: "Does it cover commercial or mixed-use buildings?",
        a: "Not yet. Reports are for houses and small residential buildings in the places we model. The free address check tells you if we can model one.",
      },
    ],
    cta: { label: "Write to us about several homes", mail: "Several homes" },
  },
  {
    slug: "contractors",
    name: "Contractors",
    kicker: "for drainage, landscape, roofing and waterproofing pros",
    title: "Your client's block, before you quote the job.",
    lead:
      "Homeowners call you after the water came in. The report shows where storm water runs and stands around their house in the storms we model, where the wind hits the walls hardest, and how the ground has moved. When your client shares it, you start the visit knowing the block.",
    description:
      "For drainage, landscaping, roofing and waterproofing contractors: when a client shares their SPARC Labs report, see where storm water runs around the house and where the wind hits, before you quote.",
    accent: "var(--ground)",
    momentsTitle: "Where it helps your work",
    moments: [
      {
        t: "Drainage and grading",
        b: "Where water comes from and where it stands in the modelled storms: the street, the neighbour's lot or the roof. You design the fix; the report shows the problem.",
      },
      {
        t: "Waterproofing",
        b: "Which walls the water reaches in each modelled storm, and how deep it stands there. Useful before deciding between the inside and the outside.",
      },
      {
        t: "Roofing and siding",
        b: "The strongest storm gusts on record for the area and which walls face the cold winter wind. Not a wind-load design.",
      },
      {
        t: "Trees and shade",
        b: "How hot the street runs on summer afternoons and nights, and where shade would sit on the lot through the day.",
      },
    ],
    getsTitle: "How it works with your clients",
    gets: [
      {
        t: "Your client owns it",
        b: "The homeowner orders the report. If they want you to see it, they send you a view-only link they can turn off.",
      },
      {
        t: "Start with the free check",
        b: "Send a client to the address check to see whether we model their block. Free, no sign-up.",
        href: "/check",
        link: "Try the address check",
      },
      {
        t: "Before and after",
        b: "When a project our models can represent is built, the next run of the house includes it, so the owner sees what it changed in the same storms.",
      },
      SAMPLE,
    ],
    never: [
      "Recommend, rank or refer contractors. We do not sell leads and take no fees, from you or from homeowners",
      "Design drainage, grading or structures. The report shows the problem; a licensed professional designs the fix",
      "Let anyone use a finding to frighten a homeowner into a sale. Please quote the report's own words and ranges",
    ],
    faq: [
      {
        q: "Can I buy a report for a client?",
        a: "We plan to sell to anyone at the public price, the same as a homeowner pays, once our attorney has confirmed the terms. Until then the homeowner orders it.",
      },
      {
        q: "Will you send me customers?",
        a: "No. We never recommend a contractor, so homeowners can trust what we tell them, and so can you.",
      },
      {
        q: "Can I put the report in my proposal?",
        a: "Only with your client's permission, and quoted with its ranges and limits. It is their report about their house.",
      },
    ],
    cta: { label: "See a sample report", href: "/report/sample" },
  },
  {
    slug: "communities",
    name: "Communities",
    kicker: "for HOAs, condo boards, civic associations and block groups",
    title: "See the whole block together.",
    lead:
      "Water does not stop at a property line. When a block floods, a street runs hot or a slope moves, it is everyone's problem and nobody's file. We model the whole block at one metre, so a group can see where the water comes from and where it goes, and talk about it with the same picture in front of them.",
    description:
      "For HOAs, condo boards, civic associations and block groups: a talk and a shared look at how the block handles storms, heat, wind and ground movement.",
    accent: "var(--heat)",
    momentsTitle: "When groups come to us",
    moments: [
      {
        t: "After a storm that hit several homes",
        b: "A shared picture of where the water ran, in the storms we model, takes the argument out of the meeting.",
      },
      {
        t: "Planning reserves or repairs",
        b: "Boards deciding what to fix first: drains, grading, roofs, trees. The models show which problems are the block's and which are one house's.",
      },
      {
        t: "Applying for a resilience grant",
        b: "Many grants ask what the problem is and where. A block study gives a clear, sourced answer to that question.",
      },
      {
        t: "A heat summer",
        b: "Which streets run hottest on summer nights and where shade would help most, in outdoor comfort (PET) and air temperature, named as what they are.",
      },
    ],
    getsTitle: "What we can do today",
    gets: [
      {
        t: "A free talk",
        b: "A short session for your members on reading the block, with a sample report on a demonstration house. Offered to any group on the same terms.",
      },
      {
        t: "Homes order for themselves",
        b: "Each member who wants a house report orders it, and decides on their own whether to share it.",
      },
      {
        t: "Shared maps mark no house",
        b: "Anything we show a group is about the block. No house is marked, nothing is used to enforce rules, and nothing is attached to a sale.",
      },
      SAMPLE,
    ],
    never: [
      "Mark any member's house on a shared map",
      "Give the group anyone's report without that owner's own choice",
      "Rank homes, streets or neighbours",
      "Sell anything we learn about the block",
    ],
    faq: [
      {
        q: "Is there a plan for a whole association?",
        a: "We are designing one, with a single invoice and the block watched together by Field Station. It starts with a free pilot for one group. Write to us if yours would like to be considered.",
      },
      {
        q: "Do you work outside Philadelphia?",
        a: "Reports cover the places we model, starting with Philadelphia. The free address check tells you whether we model a block.",
      },
    ],
    cta: { label: "Ask for a talk", mail: "A talk for our group" },
  },
];

export function audience(slug: string): Audience | undefined {
  return AUDIENCES.find((a) => a.slug === slug);
}

/** The comparison on /free-scores: one row per question a person asks. */
export const SCORE_ROWS: { q: string; zone: string; score: string; ours: string }[] = [
  {
    q: "What it is",
    zone: "One letter from FEMA's flood map, used to decide whether flood insurance is required.",
    score: "A number for each hazard from a national model, often 1 to 10.",
    ours: "A report on the block around one house: the storms we model, what the water, heat, ground and wind do there, in plain words.",
  },
  {
    q: "What it is made from",
    zone: "FEMA's engineering studies, often years old. The map date is printed on it.",
    score: "National data sets and a model run the same way for every address in the country.",
    ours: "Open public data and our own models, run for this block at one metre: ground height, buildings, streets, soils, rain, weather and satellite radar.",
  },
  {
    q: "What it says about this house",
    zone: "Whether the mapped flood area touches the lot.",
    score: "Where the address falls on the scale.",
    ours: "How deep water stands at the walls in each storm we model, how hot the street runs by the hour, how the ground has moved, the wind on each wall. Each with its range.",
  },
  {
    q: "Can you see why",
    zone: "Partly: the map and its study are public.",
    score: "Usually not for one address.",
    ours: "Yes. Every finding names its source, its date, its method and what it cannot tell you.",
  },
  {
    q: "If it is wrong",
    zone: "A formal map change through FEMA.",
    score: "Depends on the provider.",
    ours: "Send us the fact (an elevation certificate, a FEMA letter, work you have done). We correct the report for free, and refund it if it was materially wrong.",
  },
  {
    q: "Who looks at it",
    zone: "Lenders and insurers.",
    score: "Software.",
    ours: "Our checks, then a person, before it is sent.",
  },
  {
    q: "Cost",
    zone: "Free.",
    score: "Often free to look up; more detail may cost extra.",
    ours: "One price for the report, set out on the pricing page.",
  },
];
