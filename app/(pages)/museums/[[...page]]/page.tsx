import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import MuseumCard from "@/components/ui/MuseumCard";
import { PageBody, PageTitle } from "@/components/ui/PageBody";
import { DEMO_PATH } from "@/lib/demo";
import { nowShowing } from "@/lib/museums";
import { FREE_TIER_LINE, signupHref } from "@/lib/plans";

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

export default async function MuseumsPage({ params }: Props) {
  const n = pageNumber((await params).page);
  if (!n) notFound();
  const showing = await nowShowing(PAGE, (n - 1) * PAGE);
  if (showing && n > 1 && !showing.museums.length) notFound();
  const last = showing ? Math.ceil(showing.total / PAGE) : 1;

  // a handful of museums get room to breathe: the latest across the page, the others two by two
  const few = n === 1 && Boolean(showing && showing.museums.length < 6);

  return (
    <PageBody>
      <PageTitle
        title="Now showing"
        lede={
          showing && !showing.museums.length
            ? "No museum is showing right now. The first could be yours."
            : "Museums open on Muse today, hung by the artists themselves. Walk in: the latest shows come first."
        }
        aside={
          <Link href={DEMO_PATH} className="btn-ghost">
            Walk the demo
          </Link>
        }
      />

      {showing?.museums.length ? (
        <ul className={`mt-10 grid gap-5 md:mt-14 md:gap-6 ${few ? "md:grid-cols-2" : "sm:grid-cols-2 lg:grid-cols-3"}`}>
          {showing.museums.map((museum, i) => {
            const wide = few && i === 0 && showing.museums.length % 2 === 1;
            return (
              <li key={museum.slug} className={wide ? "md:col-span-2" : ""}>
                <MuseumCard museum={museum} wide={wide} />
              </li>
            );
          })}
        </ul>
      ) : null}
      {showing ? null : <p className="mt-10 text-copy text-ash">The list couldn&apos;t be loaded just now. Try again in a minute.</p>}

      {last > 1 ? (
        <nav aria-label="Pages" className="mt-12 flex items-center justify-center gap-6">
          {n > 1 ? (
            <Link href={n === 2 ? "/museums" : `/museums/${n - 1}`} className="btn-ghost btn-compact">
              Previous
            </Link>
          ) : null}
          <span className="text-ui text-ash lining-nums">
            Page {n} of {last}
          </span>
          {n < last ? (
            <Link href={`/museums/${n + 1}`} className="btn-ghost btn-compact">
              Next
            </Link>
          ) : null}
        </nav>
      ) : null}

      <section className="mt-16 flex flex-col gap-5 border-t border-bone/10 pt-10 sm:flex-row sm:items-center sm:justify-between md:mt-24">
        <div>
          <h2 className="font-display text-[1.75rem] leading-tight text-bone">Yours could hang here too</h2>
          <p className="mt-1.5 text-copy text-ash">{FREE_TIER_LINE}</p>
        </div>
        <Link href={signupHref("resident")} className="btn-primary shrink-0">
          Open your own
        </Link>
      </section>
    </PageBody>
  );
}
