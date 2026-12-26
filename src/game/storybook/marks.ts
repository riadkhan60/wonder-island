/** Which stories have been read, and at which page the book was closed. */
import { EVERYBODY, EXTRAS, HOSTS } from "@/game/chapter/cast";

export interface Book {
  read: readonly string[];
  page: string | null;
}

export const NEW_BOOK: Book = { read: [], page: null };

const WHO = new Set(["milo", ...[...EVERYBODY, ...HOSTS, ...EXTRAS].map(({ id }) => id)]);
const isInBook = (who: unknown): who is string => WHO.has(who as string);

export const markRead = (book: Book, who: string): Book => (isInBook(who) && !book.read.includes(who) ? { ...book, read: [...book.read, who] } : book);
export const openAt = (book: Book, who: string): Book => (isInBook(who) && book.page !== who ? { ...book, page: who } : book);

/** Whatever was saved, by whichever version of the game: what is good of it. */
export function sanitizeBook(saved: unknown): Book {
  const { read, page } = (saved ?? {}) as Partial<Record<keyof Book, unknown>>;
  return { read: Array.isArray(read) ? [...new Set(read.filter(isInBook))] : [], page: isInBook(page) ? page : null };
}
