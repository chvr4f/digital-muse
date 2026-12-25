import type { Metadata } from "next";
import type { ReactNode } from "react";
import Link from "next/link";
import PlaceholderPage, { Lede } from "@/components/ui/PlaceholderPage";

export const metadata: Metadata = {
  title: "Privacy",
  description: "What Muse keeps about visitors, collectors and artists, who else handles it, and how to take it with you or delete it.",
  alternates: { canonical: "/privacy" },
};

// TODO before launch: this page describes what the code does (keep it in step with it). It still
// needs a lawyer's or the owner's eye, and the facts only the owner has: who runs Muse and
// from which address, the legal grounds, where the servers stand, and how to complain.

const link = "text-gilt underline decoration-gilt/40 underline-offset-4 hover:text-bone";

function Part({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="mt-14 w-full text-left">
      <h2 className="font-display text-[1.75rem] font-light leading-tight text-bone">{title}</h2>
      <div className="mt-4 flex flex-col gap-4 text-[0.9375rem] font-light leading-[1.75] text-bone/80">{children}</div>
    </section>
  );
}

export default function PrivacyPage() {
  return (
    <PlaceholderPage
      label="Privacy"
      title={
        <>
          Your privacy,
          <br />
          <span className="italic">in plain words.</span>
        </>
      }
    >
      <Lede>
        What Muse keeps, why, and how to have it removed. No advertising, no trackers from other companies, nothing sold. Before
        the doors open to the public, this page will also say who runs Muse and where.
      </Lede>

      <Part title="When you visit a museum">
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

      <Part title="When you sign, admire, follow or write">
        <p>
          A guestbook entry shows the name you signed with. Artists see who follows them and who admires a piece. An enquiry goes to
          the artist with your name, your email address and what you wrote; a letter to Muse goes to the people who run it.
        </p>
        <p>
          To keep robots out, someone writing without an account is counted by a scrambled code made from their network address. It
          is deleted after a day.
        </p>
      </Part>

      <Part title="When you have an account">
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

      <Part title="When you ask the AI for help">
        <p>
          Only when an artist presses the button: a small copy of the picture, or the titles, labels and colours of the pieces in a
          room, go to Groq, the company that runs the AI model, and the suggestion comes back. Nothing about visitors is ever sent.
        </p>
      </Part>

      <Part title="Cookies">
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

      <Part title="Who else handles it">
        <p>
          Supabase stores the database, the pictures and the recordings, and signs people in. Google takes part only if you sign in
          with it, and Groq only as described above. Seeing a piece on your wall opens it in your phone&apos;s own viewer, by Apple
          or Google.
        </p>
      </Part>

      <Part title="Taking it with you, or leaving">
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
    </PlaceholderPage>
  );
}
