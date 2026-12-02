"use client";

import dynamic from "next/dynamic";
import { useEffect, useState } from "react";
import { HeroTimelapse } from "@/components/marketing/HeroTimelapse";

// Which hero the landing page shows. The time-lapse is the default; ?hero=model
// shows the architect's-model alternative (src/components/marketing/HeroModel.tsx)
// so Kyle can compare the two on the real page before picking (2 Dec 2026).
// The choice is read in the browser, so the page stays static and the default
// visitor never downloads the alternative.

const HeroModel = dynamic(() => import("@/components/marketing/HeroModel").then((m) => m.HeroModel), { ssr: false });

export function HeroSwitch() {
  const [which, setWhich] = useState<"timelapse" | "model">("timelapse");
  useEffect(() => {
    const q = new URLSearchParams(window.location.search).get("hero");
    // eslint-disable-next-line react-hooks/set-state-in-effect -- read once from the URL after hydration
    if (q === "model") setWhich("model");
  }, []);
  return which === "model" ? <HeroModel /> : <HeroTimelapse />;
}
