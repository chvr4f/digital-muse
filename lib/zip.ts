/**
 * A small ZIP writer: files are stored as they are (pictures don't compress further), so
 * it needs no library and can stream. Used by the account export, and by the "view in your
 * room" files for iPhones, which are ZIPs whose contents must start on 64-byte boundaries.
 */

export type ZipEntry = { name: string; data: Uint8Array };

const TABLE = Uint32Array.from({ length: 256 }, (_, n) => {
  let c = n;
  for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
  return c >>> 0;
});

export function crc32(data: Uint8Array) {
  let c = 0xffffffff;
  for (let i = 0; i < data.length; i++) c = TABLE[(c ^ data[i]) & 255] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}

const MAX = 0xffffffff;
const UTF8_NAMES = 0x0800;

/** DOS date and time, two-second steps, as ZIP stores them. */
function dosTime(date: Date) {
  const time = (date.getUTCHours() << 11) | (date.getUTCMinutes() << 5) | (date.getUTCSeconds() >> 1);
  const day = ((Math.max(1980, date.getUTCFullYear()) - 1980) << 9) | ((date.getUTCMonth() + 1) << 5) | date.getUTCDate();
  return { time, day };
}

export class ZipWriter {
  private offset = 0;
  private directory: Uint8Array[] = [];
  private stamp = dosTime(new Date());
  private align: number;

  constructor(align = 1) {
    this.align = align;
  }

  /** The bytes to write for one file. */
  add({ name, data }: ZipEntry): Uint8Array[] {
    const path = new TextEncoder().encode(name);
    const crc = crc32(data);
    // an "extra field" pads the header so the file itself starts on a boundary
    const start = this.offset + 30 + path.length;
    let pad = (this.align - (start % this.align)) % this.align;
    if (pad > 0 && pad < 4) pad += this.align;
    if (this.offset + 30 + path.length + pad + data.length > MAX) throw new Error("This archive would be over 4 GB.");

    const header = new Uint8Array(30 + path.length + pad);
    const h = new DataView(header.buffer);
    h.setUint32(0, 0x04034b50, true);
    h.setUint16(4, 20, true);
    this.describe(h, 6, crc, data.length, path.length, pad);
    header.set(path, 30);
    if (pad) {
      h.setUint16(30 + path.length, 0x1986, true); // the id USDZ writers use for padding
      h.setUint16(32 + path.length, pad - 4, true);
    }

    const entry = new Uint8Array(46 + path.length);
    const e = new DataView(entry.buffer);
    e.setUint32(0, 0x02014b50, true);
    e.setUint16(4, 0x0314, true); // made on Unix: names are taken as they are, not as DOS code pages
    e.setUint16(6, 20, true);
    this.describe(e, 8, crc, data.length, path.length, 0);
    e.setUint32(38, 0o100644 * 0x10000, true); // an ordinary file anyone can read
    e.setUint32(42, this.offset, true);
    entry.set(path, 46);
    this.directory.push(entry);

    this.offset += header.length + data.length;
    return [header, data];
  }

  /** The table of contents that closes the archive. */
  end(): Uint8Array[] {
    const size = this.directory.reduce((sum, d) => sum + d.length, 0);
    const tail = new Uint8Array(22);
    const t = new DataView(tail.buffer);
    t.setUint32(0, 0x06054b50, true);
    t.setUint16(8, this.directory.length, true);
    t.setUint16(10, this.directory.length, true);
    t.setUint32(12, size, true);
    t.setUint32(16, this.offset, true);
    return [...this.directory, tail];
  }

  /** The run of fields the file header and the table of contents share. */
  private describe(view: DataView, at: number, crc: number, size: number, nameLength: number, extra: number) {
    view.setUint16(at, UTF8_NAMES, true);
    view.setUint16(at + 2, 0, true); // stored, not compressed
    view.setUint16(at + 4, this.stamp.time, true);
    view.setUint16(at + 6, this.stamp.day, true);
    view.setUint32(at + 8, crc, true);
    view.setUint32(at + 12, size, true);
    view.setUint32(at + 16, size, true);
    view.setUint16(at + 20, nameLength, true);
    view.setUint16(at + 22, extra, true);
  }
}

/** A whole archive in memory. */
export function zip(entries: ZipEntry[], align = 1): Uint8Array<ArrayBuffer> {
  const writer = new ZipWriter(align);
  const parts = [...entries.flatMap((e) => writer.add(e)), ...writer.end()];
  const out = new Uint8Array(parts.reduce((sum, p) => sum + p.length, 0));
  let at = 0;
  for (const part of parts) {
    out.set(part, at);
    at += part.length;
  }
  return out;
}

/** An archive written as its files arrive, one at a time, so a large collection never sits in memory. */
export function zipStream(entries: AsyncGenerator<ZipEntry>): ReadableStream<Uint8Array> {
  const writer = new ZipWriter();
  return new ReadableStream({
    async pull(controller) {
      const { value, done } = await entries.next();
      if (done) {
        writer.end().forEach((part) => controller.enqueue(part));
        controller.close();
      } else {
        writer.add(value).forEach((part) => controller.enqueue(part));
      }
    },
    async cancel() {
      await entries.return(undefined);
    },
  });
}
