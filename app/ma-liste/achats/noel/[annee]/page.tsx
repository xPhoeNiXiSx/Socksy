import Link from "next/link";
import { notFound } from "next/navigation";

import { formatCents } from "@/lib/money";
import { groupByRecipient, listPurchases, splitByChristmas } from "@/lib/purchases";

import { Hero } from "../../../../ui/hero";
import { OwnerNav } from "../../../../ui/owner-nav";
import { SetupScreen, missingConfig } from "../../../../ui/setup";
import { TopBar } from "../../../../ui/topbar";
import { wishMeta } from "../../../../ui/wish-details";

export const dynamic = "force-dynamic";

/** Les achats d'un Noël passé, en lecture seule, pour garder l'historique. */
export default async function ChristmasArchivePage({
  params,
}: {
  params: Promise<{ annee: string }>;
}) {
  const missing = missingConfig();
  if (missing.length > 0) return <SetupScreen missing={missing} />;

  const year = Number((await params).annee);
  // Le proxy a déjà vérifié la session avant d'arriver ici.
  const archive = splitByChristmas(await listPurchases()).archives.find((a) => a.year === year);
  if (!archive) notFound();

  const groups = groupByRecipient(archive.purchases);

  return (
    <main className="page with-nav">
      <TopBar />
      <Link href="/ma-liste/achats" className="back">
        ← Mes achats
      </Link>
      <Hero kicker="Archives" title={`Noël ${year}`} />

      <p className="total">
        Total dépensé <strong>{formatCents(archive.totalCents)}</strong>
      </p>

      {groups.map((group) => (
        <section key={group.recipient} className="group">
          <h2 className="group-title">
            {group.recipient}
            {group.totalCents > 0 ? (
              <span className="group-meta">{formatCents(group.totalCents)}</span>
            ) : null}
          </h2>
          <ul className="cards">
            {group.purchases.map((purchase) => {
              const meta = wishMeta(purchase);
              return (
                <li key={purchase.id} className="card">
                  {purchase.imageUrl ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img
                      className="card-thumb"
                      src={purchase.imageUrl}
                      alt=""
                      loading="lazy"
                      referrerPolicy="no-referrer"
                    />
                  ) : null}
                  <div className="card-body">
                    <span className="card-title">{purchase.title}</span>
                    {meta ? <span className="card-meta">{meta}</span> : null}
                    {purchase.giftCard ? <span className="tag">Carte cadeau</span> : null}
                    {purchase.link ? (
                      <a className="card-meta" href={purchase.link} target="_blank" rel="noopener noreferrer">
                        Voir le lien
                      </a>
                    ) : null}
                  </div>
                </li>
              );
            })}
          </ul>
        </section>
      ))}

      <OwnerNav active="achats" />
    </main>
  );
}
