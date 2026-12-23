import type { Metadata, Viewport } from "next";

import { isChristmasSeason } from "@/lib/countdown";
import { Archivo_Black, Space_Grotesk } from "next/font/google";

import "./globals.css";

/**
 * Direction « Sticker » : Archivo Black pour le logo, les titres et les
 * prénoms, Space Grotesk pour tout le reste.
 */
const display = Archivo_Black({
  subsets: ["latin"],
  weight: "400",
  variable: "--font-display",
  display: "swap",
});

const body = Space_Grotesk({
  subsets: ["latin"],
  variable: "--font-body",
  display: "swap",
});

export const metadata: Metadata = {
  title: "Socksy",
  description: "Ma liste d'envies, à partager avec la famille, et la surprise gardée.",
  // Ce que iOS lit quand le site est posé sur l'écran d'accueil.
  appleWebApp: { capable: true, title: "Socksy", statusBarStyle: "default" },
};

// La direction dépend de la date : rien n'est figé au moment du build.
export const dynamic = "force-dynamic";

export function generateViewport(): Viewport {
  return {
    width: "device-width",
    initialScale: 1,
    // Le papier de la direction en cours (voir globals.css).
    themeColor: isChristmasSeason() ? "#fff4e4" : "#f3f0ff",
  };
}

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html
      lang="fr"
      className={`${display.variable} ${body.variable}`}
      data-season={isChristmasSeason() ? "noel" : "annee"}
    >
      <body>{children}</body>
    </html>
  );
}
