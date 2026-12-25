import type { Metadata } from "next";
import Link from "next/link";
import { textLink } from "@/components/auth/fields";
import ContactForm from "@/components/ui/ContactForm";
import { PageBody, PageTitle } from "@/components/ui/PageBody";
import { isTopic } from "@/lib/contact";
import { getCurrentUser, getProfile } from "@/lib/dal";
import { FAQ } from "@/lib/faq";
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
    <PageBody className="grid items-start gap-10 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.15fr)] lg:gap-20">
      <div className="lg:sticky lg:top-[calc(var(--header-h)+4rem)]">
        <PageTitle
          title="A person reads this."
          lede="Tell us about your work and the museum you have in mind, or what went wrong. The answer comes to your email."
        />
        <div className="mt-8 hidden border-t border-bone/10 pt-6 lg:block">
          <h2 className="text-ui font-medium text-bone">Answered already</h2>
          <ul className="mt-3 flex flex-col gap-2.5 text-ui">
            {FAQ.map(({ id, title, questions }) => (
              <li key={id}>
                <Link href={`/help#${id}`} className={textLink}>
                  {title}
                </Link>
                <span className="text-stone"> · {questions[0].q}</span>
              </li>
            ))}
          </ul>
        </div>
        {CONTACT_EMAIL ? (
          <p className="mt-8 text-ui text-ash">
            Or write to{" "}
            <a href={`mailto:${CONTACT_EMAIL}`} className={textLink}>
              {CONTACT_EMAIL}
            </a>
          </p>
        ) : null}
      </div>
      <div className="rounded-md border border-bone/12 bg-plaque p-5 sm:p-8">
        <ContactForm name={profile?.display_name ?? ""} email={user?.email ?? ""} topic={isTopic(about) ? about : "museum"} />
      </div>
      <p className="text-ui text-ash lg:hidden">
        The{" "}
        <Link href="/help" className={textLink}>
          information desk
        </Link>{" "}
        answers the common questions at once.
      </p>
    </PageBody>
  );
}
