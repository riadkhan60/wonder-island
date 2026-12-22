import type { Metadata, Viewport } from "next";
import "@fontsource-variable/fredoka";
import { ABOUT } from "@/game/config/about";
import "./globals.css";

export const metadata: Metadata = {
  title: ABOUT.title,
  description: ABOUT.description,
  applicationName: ABOUT.name,
  appleWebApp: { capable: true, title: ABOUT.name, statusBarStyle: "default" },
  formatDetection: { telephone: false },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  // The game uses pinch and drag for its own camera, so the page itself must not zoom.
  maximumScale: 1,
  userScalable: false,
  viewportFit: "cover",
  themeColor: ABOUT.themeColor,
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
