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
          <ul>
            {room.pieces.map((p) => (
              <li key={p.id}>
                {p.title || "Untitled"}
                {p.credit || p.year ? `, ${p.credit ?? p.year}` : ""}
                {p.medium ? `. ${p.medium}` : ""}
              </li>
            ))}
          </ul>
        </section>
      ))}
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
