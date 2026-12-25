import { FREE_TIER_LINE } from "./plans";

export type Question = { q: string; a: string };

/**
 * What people ask first, for the help page (and the search engines that read it). Only what the
 * product does today; keep it in step with lib/plans.ts and the Studio.
 */
export const FAQ: { id: string; title: string; questions: Question[] }[] = [
  {
    id: "visiting",
    title: "Visiting",
    questions: [
      {
        q: "Do I need an account to walk through a museum?",
        a: "No. Open the link and walk in. An account lets you admire pieces, follow artists and sign guestbooks under your own name; it's free.",
      },
      {
        q: "What do I need to see the rooms?",
        a: "A current browser on a computer, tablet or phone. Nothing to install. Where a browser can't draw the rooms, the same museum opens as a page, and you can choose that page yourself from the welcome text.",
      },
      {
        q: "How do I move around?",
        a: "Scroll or use the arrow keys to walk, drag to look, and click a piece to see it closely. The guided tour walks for you.",
      },
      {
        q: "Can I see a piece on my own wall?",
        a: "Yes, when the artist has given its size: open the piece on a phone and press “See it on your wall”. It hangs at its true size.",
      },
      {
        q: "How do I buy a piece?",
        a: "You buy from the artist. Where a piece has a price, press Enquire and your message goes to them; they answer you by email. Muse takes no part in the sale.",
      },
    ],
  },
  {
    id: "artists",
    title: "For artists",
    questions: [
      {
        q: "What do I need to open a museum?",
        a: `Pictures of your work and a name for the door. Upload them, choose a room, hang them, and share the link. ${FREE_TIER_LINE}`,
      },
      {
        q: "Which files can I upload?",
        a: "JPEG, PNG, WebP and AVIF pictures, and HEIC where your browser can open it, up to 60 MB each. Audio guides can be recorded in the Studio, or uploaded as MP3, M4A, OGG or WebM.",
      },
      {
        q: "Do I keep the rights to my work?",
        a: "Yes, all of them. Muse keeps your pictures to show them in your museum. Delete a piece and its files are deleted too.",
      },
      {
        q: "Can I put my museum on my own site?",
        a: "Yes. Share, in the Studio, has the code to paste, a QR code, and labels to print for a real wall.",
      },
      {
        q: "Can I change the address later?",
        a: "Yes, in Settings. Old links and printed codes keep leading to your museum.",
      },
      {
        q: "Can I plan exhibitions ahead?",
        a: "Yes. Give a room dates and it opens and closes by itself. A closed exhibition can stay open for visits as a past one.",
      },
    ],
  },
  {
    id: "plans",
    title: "Plans",
    questions: [
      {
        q: "When can I pay for Curator or Patron?",
        a: "Billing isn't open yet. Choose a plan when you sign up and you start free on Resident; we keep your choice and tell you when it opens.",
      },
      {
        q: "What happens to my work if I change plans?",
        a: "Nothing is deleted. Your plan decides how much you can add, not what you have.",
      },
    ],
  },
  {
    id: "privacy",
    title: "Privacy",
    questions: [
      {
        q: "What does an artist learn about me when I visit?",
        a: "That someone came, how long they stayed and which pieces they stopped at. Never who. If you follow, admire, sign or write, you do that with your name.",
      },
      {
        q: "How do I take my data with me, or delete everything?",
        a: "Your account page has both: a download with your pictures and everything you've written, and a button that deletes the account with all of it.",
      },
    ],
  },
];
