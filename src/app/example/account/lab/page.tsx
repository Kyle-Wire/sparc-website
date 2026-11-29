import { redirect } from "next/navigation";

// The flood lab now lives inside the home playground.
export default function DemoLab() {
  redirect("/example/account/playground");
}
