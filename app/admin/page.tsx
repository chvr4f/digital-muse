import { redirect } from "next/navigation";

/** The back room has one page so far. */
export default function AdminHome() {
  redirect("/admin/reports");
}
