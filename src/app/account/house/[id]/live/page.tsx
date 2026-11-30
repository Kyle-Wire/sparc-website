import { notFound } from "next/navigation";
import { HomeLive } from "@/components/live/HomeLive";
import { assembleLive } from "@/lib/live/assemble";
import { catalogFile, currentUser, homeFile, houseArea, houseBundle, ownOrder } from "@/lib/house/server";
import "@/components/house/house.css";

export const dynamic = "force-dynamic";

// The household's live page for their own delivered house: today's official
// forecasts for the house's area (the address is geocoded here and rounded to
// about 2 km before any outside service sees it), the home record the runner
// uploaded, and the projects the household added themselves.
export default async function LivePage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const own = await ownOrder(id);
  if (!own || own.order.status !== "delivered") notFound();
  const { supabase } = await currentUser();
  const [house, state, catalog, point, mine] = await Promise.all([
    houseBundle(own.userId, id),
    homeFile(own.userId, id),
    catalogFile(),
    houseArea(own.order),
    supabase
      .from("house_projects")
      .select("project,built_on")
      .eq("order_id", id)
      .is("removed_on", null)
      .order("built_on", { ascending: false })
      .then(({ data }) => (data ?? []) as { project: string; built_on: string }[], () => []),
  ]);
  const props = await assembleLive({
    label: house?.label ?? "your house",
    house,
    state,
    point,
    mine,
    catalog,
    post: { projects: `/api/house/${id}/projects`, observations: `/api/house/${id}/observations` },
    playgroundHref: `/account/house/${id}/playground`,
  });
  return <HomeLive {...props} />;
}
