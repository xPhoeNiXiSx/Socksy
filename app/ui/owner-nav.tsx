import Link from "next/link";

type Tab = "liste" | "achats";

const TABS: { id: Tab; href: string; label: string }[] = [
  { id: "liste", href: "/ma-liste", label: "Ma liste" },
  { id: "achats", href: "/ma-liste/achats", label: "Mes achats" },
];

/** Barre flottante en bas des pages privées : passer de la liste aux achats. */
export function OwnerNav({ active }: { active: Tab }) {
  return (
    <nav className="owner-nav" aria-label="Mes pages">
      {TABS.map((tab) => (
        <Link
          key={tab.id}
          href={tab.href}
          className={tab.id === active ? "on" : undefined}
          aria-current={tab.id === active ? "page" : undefined}
        >
          {tab.label}
        </Link>
      ))}
    </nav>
  );
}
