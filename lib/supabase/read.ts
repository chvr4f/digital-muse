/** What Supabase answers: the data, or why there is none. */
type Answer = { data: unknown; error: { message: string; code?: string } | null };
/** The data of an answer without an error. */
type Data<A extends Answer> = Extract<A, { error: null }>["data"];

/**
 * The data a page can't do without. A query that failed is not an empty answer: this throws, so
 * the page says "try again" rather than that a museum doesn't exist, that a library is empty, or
 * that a room's walls are bare (which someone might then save).
 */
export function read<A extends Answer>(answer: A, what: string): Data<A> {
  if (answer.error) throw new Error(`Couldn't read ${what}: ${answer.error.message || answer.error.code || "no reason given"}`);
  return answer.data as Data<A>;
}
