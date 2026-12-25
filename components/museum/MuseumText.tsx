import Link from "next/link";
import { datesLine, dayName } from "@/lib/exhibition";
import type { PublicMuseum } from "./types";

/** The museum as text, for screen readers and search engines (the 3D can't be read aloud). */
export default function MuseumText({ museum }: { museum: PublicMuseum }) {
  return (
    <div className="sr-only">
      <h1>
        {museum.demo ? museum.name : `${museum.name}, a museum by ${museum.artist.name}`}
      </h1>
      {museum.artist.bio ? <p>{museum.artist.bio}</p> : null}
      {museum.rooms.map((room) => (
        <section key={room.id}>
          <h2>{room.name}</h2>
          {datesLine(room) ? <p>{datesLine(room)}</p> : null}
          {room.intro ? <p>{room.intro}</p> : null}
          <ul>
            {room.pieces.map((p) => (
              <li key={p.id}>
                {museum.demo ? (
                  p.title || "Untitled"
                ) : (
                  // off screen, but a crawler's way to each work's own page; nobody tabs into it
                  <Link href={`/m/${museum.slug}/w/${p.id}`} prefetch={false} tabIndex={-1}>
                    {p.title || "Untitled"}
                  </Link>
                )}
                {p.credit || p.year ? `, ${p.credit ?? p.year}` : ""}
                {p.medium ? `. ${p.medium}` : ""}
              </li>
            ))}
          </ul>
        </section>
      ))}
      {museum.coming.length ? (
        <section>
          <h2>Opening next</h2>
          <ul>
            {museum.coming.map((show) => (
              <li key={show.id}>
                {show.name}, {dayName(show.opensOn!)}
              </li>
            ))}
          </ul>
        </section>
      ) : null}
      {museum.artist.email ? (
        <p>
          Contact: <a href={`mailto:${museum.artist.email}`}>{museum.artist.email}</a>
        </p>
      ) : null}
      {museum.artist.website ? (
        <p>
          Website: <a href={museum.artist.website}>{museum.artist.website}</a>
        </p>
      ) : null}
    </div>
  );
}
