import Link from "next/link";

import type { WishSort } from "@/lib/wishes";

const OPTIONS: { value: WishSort; label: string }[] = [
  { value: "preference", label: "Préférence" },
  { value: "ajout", label: "Ordre d'ajout" },
  { value: "prix", label: "Prix croissant" },
];

/**
 * Le choix du tri, en pastilles. Le tri vit dans l'adresse (`?tri=prix`) :
 * pas de script, et un lien partagé garde l'ordre choisi.
 */
export function SortBar({ path, current }: { path: string; current: WishSort }) {
  return (
    <nav className="sort-bar" aria-label="Trier la liste">
      <span className="sort-label">Trier</span>
      {OPTIONS.map((option) => (
        <Link
          key={option.value}
          href={option.value === "preference" ? path : `${path}?tri=${option.value}`}
          className={option.value === current ? "sort-chip active" : "sort-chip"}
          aria-current={option.value === current ? "true" : undefined}
          scroll={false}
        >
          {option.label}
        </Link>
      ))}
    </nav>
  );
}
