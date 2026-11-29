import type { Route } from "next";
import { redirect } from "next/navigation";

// The flood lab now lives inside the home playground.
export default async function LabPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  redirect(`/account/house/${id}/playground` as Route);
}
