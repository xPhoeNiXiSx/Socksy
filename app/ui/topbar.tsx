import Link from "next/link";

import { daysUntilChristmas, isChristmasSeason } from "@/lib/countdown";

import { LogoMark } from "./logo-mark";

export function TopBar() {
  // Le compte à rebours n'a de sens qu'à l'approche de Noël.
  const days = isChristmasSeason() ? daysUntilChristmas() : null;
  return (
    <header className="topbar">
      <Link href="/" className="logo">
        <LogoMark />
        socksy
      </Link>
      {days === null ? null : (
        <span className="chip">{days === 0 ? "C'est Noël !" : `J-${days}`}</span>
      )}
    </header>
  );
}
