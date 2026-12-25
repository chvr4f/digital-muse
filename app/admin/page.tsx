import { redirect } from "next/navigation";

/** The back room opens on what needs a decision first. */
export default function AdminHome() {
  redirect("/admin/reports");
}
