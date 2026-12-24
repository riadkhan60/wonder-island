/**
 * The photographs of Photo Flight that have been developed so far: what the
 * things on the airfield look like from straight above, with north at the top.
 * The scene takes them and the interface shows them. They are pictures of the
 * game itself, are kept only while the game is on, and never leave the page.
 */
import { create } from "zustand";
import type { PhotoThingId } from "@/game/logic/photoFlight";

interface PhotoStore {
  photos: Readonly<Partial<Record<PhotoThingId, HTMLCanvasElement>>>;
}

export const usePhotoStore = create<PhotoStore>()(() => ({ photos: {} }));

/** Puts one that has just been developed to the others. */
export const keepPhoto = (id: PhotoThingId, photo: HTMLCanvasElement): void => usePhotoStore.setState(({ photos }) => ({ photos: { ...photos, [id]: photo } }));
/** Throws them all away. */
export const dropPhotos = (): void => usePhotoStore.setState({ photos: {} });
