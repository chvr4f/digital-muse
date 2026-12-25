import type { Metadata } from "next";
import Link from "next/link";
import ContactForm from "@/components/ui/ContactForm";
import PlaceholderPage, { Lede } from "@/components/ui/PlaceholderPage";
import { isTopic } from "@/lib/contact";
import { getCurrentUser, getProfile } from "@/lib/dal";
import { CONTACT_EMAIL } from "@/lib/site";

export const metadata: Metadata = {
  title: "Contact",
  description: "Write to Muse. A person reads every letter.",
  alternates: { canonical: "/contact" },
};

/** `?about=rights` and the like open the form on that subject. */
export default async function ContactPage({ searchParams }: PageProps<"/contact">) {
  const [{ about }, user] = await Promise.all([searchParams, getCurrentUser()]);
  // the name is filled in as a courtesy: the letterbox stays open without it
  const profile = user ? await getProfile(user.id).catch(() => null) : null;

  return (
    <PlaceholderPage label="Talk to a human curator" title="A person reads this.">
      <Lede>
        Tell us about your work and the museum you have in mind, or what went wrong. The{" "}
        <Link href="/help" className="text-gilt underline decoration-gilt/40 underline-offset-4 hover:text-bone">
          information desk
        </Link>{" "}
        answers the common questions at once.
      </Lede>
      <div className="mt-14 w-full">
        <ContactForm name={profile?.display_name ?? ""} email={user?.email ?? ""} topic={isTopic(about) ? about : "museum"} />
      </div>
      {CONTACT_EMAIL ? (
        <p className="mt-12 text-sm font-light text-bone/60">
          Or write to{" "}
          <a href={`mailto:${CONTACT_EMAIL}`} className="text-bone underline decoration-bone/30 underline-offset-4 hover:text-gilt">
            {CONTACT_EMAIL}
          </a>
        </p>
      ) : null}
    </PlaceholderPage>
  );
}
