import type { MetadataRoute } from "next";
import { ABOUT } from "@/game/config/about";

/** Lets families add the game to a phone's home screen, where it opens full screen. */
export default function manifest(): MetadataRoute.Manifest {
  return {
    name: ABOUT.title,
    short_name: ABOUT.name,
    description: ABOUT.short,
    start_url: "/",
    display: "fullscreen",
    background_color: "#bfe6ff",
    theme_color: ABOUT.themeColor,
    icons: [{ src: "/icon.svg", sizes: "any", type: "image/svg+xml", purpose: "any" }],
  };
}
