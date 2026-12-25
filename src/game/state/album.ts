/**
 * The two big photographs that Quinn has taken at the party: the one on which
 * somebody is missing, and the one with everybody. The scene takes them and
 * the interface shows them. They are pictures of the game itself, are kept
 * only while the game is on, and never leave the page.
 */
import { create } from "zustand";

export type PictureNumber = 1 | 2;

interface AlbumStore {
  pictures: Readonly<Partial<Record<PictureNumber, HTMLCanvasElement>>>;
}

export const useAlbum = create<AlbumStore>()(() => ({ pictures: {} }));

/** Puts a picture that has just been taken into the album, instead of the one from the last time. */
export const keepPicture = (n: PictureNumber, picture: HTMLCanvasElement): void => useAlbum.setState(({ pictures }) => ({ pictures: { ...pictures, [n]: picture } }));
/** Throws them both away. */
export const dropAlbum = (): void => useAlbum.setState({ pictures: {} });
