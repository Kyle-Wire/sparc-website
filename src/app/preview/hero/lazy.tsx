"use client";

import dynamic from "next/dynamic";

export const HeroModelLazy = dynamic(() => import("@/components/marketing/HeroModel").then((m) => m.HeroModel), { ssr: false });
