import type { Metadata } from "next";
import type { ReactNode } from "react";
import Link from "next/link";
import { PageBody, PageTitle } from "@/components/ui/PageBody";
import SectionNav from "@/components/ui/SectionNav";

export const metadata: Metadata = {
  title: "Privacy",
  description: "What Muse keeps about visitors, collectors and artists, who else handles it, and how to take it with you or delete it.",
  alternates: { canonical: "/privacy" },
};

// TODO before launch: this page describes what the code does (keep it in step with it). It still
// needs a lawyer's or the owner's eye, and the facts only the owner has: who runs Muse and
// from which address, the legal grounds, where the servers stand, and how to complain.

const link = "text-gilt underline decoration-gilt/40 underline-offset-4 hover:text-bone";

/** The parts, with the short names the list beside them uses. */
const SECTIONS = [
  { id: "visiting", label: "Visiting a museum" },
  { id: "taking-part", label: "Signing and writing" },
  { id: "account", label: "Your account" },
  { id: "ai", label: "The AI" },
  { id: "cookies", label: "Cookies" },
  { id: "others", label: "Who else handles it" },
  { id: "leaving", label: "Taking it with you" },
];

function Part({ id, title, children }: { id: string; title: string; children: ReactNode }) {
  return (
    <section id={id} aria-labelledby={`${id}-title`} className="scroll-mt-[calc(var(--header-h)+1.5rem)]">
      <h2 id={`${id}-title`} className="font-display text-[1.75rem] leading-tight text-bone">
        {title}
      </h2>
      <div className="mt-4 flex flex-col gap-4 text-base leading-[1.75] text-ash">{children}</div>
    </section>
  );
}

export default function PrivacyPage() {
  return (
    <PageBody>
      <PageTitle
        title="Your privacy, in plain words"
        lede="What Muse keeps, why, and how to have it removed. No advertising, no trackers from other companies, nothing sold. Before the doors open to the public, this page will also say who runs Muse and where."
      />
      <div className="mt-10 grid gap-8 lg:mt-14 lg:grid-cols-[12rem_minmax(0,42rem)] lg:gap-16">
        <SectionNav sections={SECTIONS} />
        <div className="flex flex-col gap-14">
          <Part id="visiting" title="When you visit a museum">
            <p>
              Your browser gets a random number in a cookie, so that coming back the same day isn&apos;t counted twice. Muse keeps a
              scrambled code made from it, different for every museum, so visits in one can&apos;t be matched with visits in another.
            </p>
            <p>
              With that code we keep the day, how long the visit lasted, the last room, and for how long which rooms and pieces were
              looked at. The artist sees these as numbers added together, never as a person. The times for each piece are deleted after
              400 days.
            </p>
            <p>
              While you walk, others in the same museum can see that someone else is there and in which room. Not who. Nothing of that
              is kept.
            </p>
          </Part>

          <Part id="taking-part" title="When you sign, admire, follow or write">
            <p>
              A guestbook entry shows the name you signed with. Artists see who follows them and who admires a piece. An enquiry goes to
              the artist with your name, your email address and what you wrote; a letter to Muse goes to the people who run it.
            </p>
            <p>
              To keep robots out, someone writing without an account is counted by a scrambled code made from their network address. It
              is deleted after a day.
            </p>
          </Part>

          <Part id="account" title="When you have an account">
            <p>
              We keep your email address, your name, and a scrambled form of your password that can&apos;t be read back. If you sign in
              with Google, Google gives us your name, address and picture instead of a password.
            </p>
            <p>
              Artists also give us what hangs in their museum: pictures, labels, recordings, a biography, and the contact address and
              website they choose to show. All of that is public once the museum is open. The microphone is used only while you record
              an audio guide.
            </p>
          </Part>

          <Part id="ai" title="When you ask the AI for help">
            <p>
              Only when an artist presses the button: a small copy of the picture, or the titles, labels and colours of the pieces in a
              room, go to Groq, the company that runs the AI model, and the suggestion comes back. Nothing about visitors is ever sent.
            </p>
          </Part>

          <Part id="cookies" title="Cookies">
            <ul className="flex flex-col gap-2">
              <li>
                <span className="text-bone">Signing in.</span> Keeps you signed in. Only when you have an account.
              </li>
              <li>
                <span className="text-bone">muse_vid.</span> The random number above, for a year, only inside museums.
              </li>
            </ul>
            <p>Your browser also remembers small things for itself, like a list you closed in the Studio. They never leave it.</p>
          </Part>

          <Part id="others" title="Who else handles it">
            <p>
              Supabase stores the database, the pictures and the recordings, and signs people in. Google takes part only if you sign in
              with it, and Groq only as described above. Seeing a piece on your wall opens it in your phone&apos;s own viewer, by Apple
              or Google.
            </p>
          </Part>

          <Part id="leaving" title="Taking it with you, or leaving">
            <p>
              <Link href="/me" className={link}>
                Your account page
              </Link>{" "}
              has a button that downloads everything you put into Muse, pictures included, and one that deletes the account. Deleting it
              removes your museum, your pictures and recordings, your entries, admires and follows, for good. An enquiry you already
              sent stays with the artist who received it.
            </p>
            <p>
              For anything else, or to have an entry you signed as a guest removed,{" "}
              <Link href="/contact" className={link}>
                write to us
              </Link>
              .
            </p>
          </Part>
        </div>
      </div>
    </PageBody>
  );
}
