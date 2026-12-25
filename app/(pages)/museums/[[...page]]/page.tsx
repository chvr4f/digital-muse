import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import MuseumCard from "@/components/ui/MuseumCard";
import PlaceholderPage, { Lede } from "@/components/ui/PlaceholderPage";
import { DEMO_PATH } from "@/lib/demo";
import { nowShowing } from "@/lib/museums";
import { signupHref } from "@/lib/plans";

/** Museums on one page. */
const PAGE = 24;

/** Built ahead and refreshed at most every five minutes. */
export const revalidate = 300;
export const generateStaticParams = () => [{ page: [] }];

/** /museums is page 1, /museums/2 page 2; anything else isn't a page. */
function pageNumber(page: string[] | undefined) {
  if (!page?.length) return 1;
  const n = Number(page[0]);
  return page.length === 1 && Number.isInteger(n) && n > 1 && n <= 1000 ? n : null;
}

type Props = PageProps<"/museums/[[...page]]">;

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const n = pageNumber((await params).page) ?? 1;
  return {
    title: n > 1 ? `Now showing, page ${n}` : "Now showing",
    description: "Museums open on Muse today: walk through real rooms hung by the artists themselves.",
    alternates: { canonical: n > 1 ? `/museums/${n}` : "/museums" },
  };
}

const step = "text-[0.75rem] uppercase tracking-[0.28em] text-gilt nav-link";

export default async function MuseumsPage({ params }: Props) {
  const n = pageNumber((await params).page);
  if (!n) notFound();
  const showing = await nowShowing(PAGE, (n - 1) * PAGE);
  if (showing && n > 1 && !showing.museums.length) notFound();
  const last = showing ? Math.ceil(showing.total / PAGE) : 1;

  return (
    <div className="flex w-full max-w-6xl flex-col items-center self-start">
      <PlaceholderPage
        label="Now showing"
        title={
          <>
            Walk in,
            <br />
            <span className="italic">the doors are open.</span>
          </>
        }
      >
        <Lede>
          {showing && !showing.museums.length
            ? "No museum is showing right now. The first could be yours."
            : "Museums on Muse, hung by the artists themselves. The latest shows come first."}
        </Lede>
      </PlaceholderPage>

      {showing?.museums.length ? (
        <ul className="mt-16 grid w-full gap-x-8 gap-y-14 sm:grid-cols-2 lg:grid-cols-3">
          {showing.museums.map((museum) => (
            <li key={museum.slug}>
              <MuseumCard museum={museum} />
            </li>
          ))}
        </ul>
      ) : null}
      {showing ? null : <p className="mt-10 text-sm font-light text-bone/60">The list couldn&apos;t be loaded just now. Try again in a minute.</p>}

      {last > 1 ? (
        <nav aria-label="Pages" className="mt-16 flex items-center gap-8">
          {n > 1 ? (
            <Link href={n === 2 ? "/museums" : `/museums/${n - 1}`} className={step}>
              Previous
            </Link>
          ) : null}
          <span className="text-sm font-light text-bone/50 lining-nums">
            Page {n} of {last}
          </span>
          {n < last ? (
            <Link href={`/museums/${n + 1}`} className={step}>
              Next
            </Link>
          ) : null}
        </nav>
      ) : null}

      <div className="mt-20 flex flex-col items-center gap-4 sm:flex-row">
        <Link href={signupHref("resident")} className="btn-primary">
          Open your own
        </Link>
        <Link href={DEMO_PATH} className="btn-ghost">
          Walk the demo
        </Link>
      </div>
    </div>
  );
}
