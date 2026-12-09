import { notFound } from "next/navigation";
import { NatureProfile } from "@/components/nature/NatureProfile";
import { natureEnabled } from "@/lib/nature/flag";
import { natureFile, ownOrder } from "@/lib/house/server";

export const dynamic = "force-dynamic";

// The household's nature profile for their own delivered house. Off (404) unless
// NATURE_PROFILE=1, and 404 for a house whose profile file hasn't been uploaded.
export default async function NaturePage({ params }: { params: Promise<{ id: string }> }) {
  if (!natureEnabled()) notFound();
  const { id } = await params;
  const own = await ownOrder(id);
  if (!own || own.order.status !== "delivered") notFound();
  const profile = await natureFile(own.userId, id);
  if (!profile) notFound();
  return <NatureProfile profile={profile} sample={false} />;
}
