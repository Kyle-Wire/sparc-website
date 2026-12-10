import type { Route } from "next";

// The rules we hold ourselves to. Moved out of the About page on 10 Dec 2026, when Principles became its own page
// (Kyle: "the principles should have its own page ... I don't want a drop-down menu option just to bring us to a
// specific part of the page"). The words are unchanged.
export const PRINCIPLES: readonly { t: string; b: string; link?: { href: Route; label: string } }[] = [
  {
    t: "We build our own models.",
    b: "Flood, heat and wind are physics we wrote and test ourselves, run street by street on the block around your house. Ground movement is not a simulation: NASA's radar measures it, and we read it for your block. Not a score licensed from someone else, and not one letter for a whole neighborhood.",
  },
  {
    t: "We tell you straight.",
    b: "You're an adult making a big decision. Findings come first, in plain words. We say where the models stop once, clearly, and don't bury the answer under it.",
  },
  {
    t: "Measured beats modeled, every time.",
    b: "Where an agency or a satellite measured something, we show the measurement and say so. A model result carries its range, and a panel with no run behind it shows no numbers.",
  },
  {
    t: "Our tests are open, misses included.",
    b: "How each model works, what it was tested against and how it did is written down for anyone who wants it. You don't need to read it to use a report, but it's there.",
    link: { href: "/how-we-test" as Route, label: "How we test" },
  },
  {
    t: "Your address stays yours.",
    b: "An address is used to find the place and then dropped. Pages, links and maps carry the neighborhood. Only a report someone has asked for is tied to a house, and it stays with them.",
  },
  {
    t: "The public record stays free.",
    b: "Flood maps, claims records and storm tracks are public, and most people never see them. Putting them on one page for any address is the free part of this site, and it stays free.",
  },
];
