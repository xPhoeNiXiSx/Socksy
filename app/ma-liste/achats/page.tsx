import Link from "next/link";

import { formatCents } from "@/lib/money";
import {
  groupByRecipient,
  listPurchases,
  listRecipients,
  splitByChristmas,
} from "@/lib/purchases";

import { Hero } from "../../ui/hero";
import { OwnerNav } from "../../ui/owner-nav";
import { SetupScreen, missingConfig } from "../../ui/setup";
import { Submit } from "../../ui/submit";
import { TopBar } from "../../ui/topbar";
import { wishMeta } from "../../ui/wish-details";
import { AddDialogs, AddForButton } from "./add-dialogs";
import {
  deletePurchaseAction,
  markBoughtAction,
  removeRecipientAction,
} from "./actions";

export const dynamic = "force-dynamic";

/** « 1 cadeau », « 2 cadeaux » : le pluriel est donné en entier. */
function plural(count: number, one: string, many: string): string {
  return `${count} ${count > 1 ? many : one}`;
}

/** « 2 cadeaux · 1 idée » : ce qui est acheté, puis les idées. */
function groupCount(purchases: { idea: boolean }[]): string {
  const ideas = purchases.filter((purchase) => purchase.idea).length;
  const bought = purchases.length - ideas;
  return [bought ? plural(bought, "cadeau", "cadeaux") : "", ideas ? plural(ideas, "idée", "idées") : ""]
    .filter(Boolean)
    .join(" · ");
}

export default async function PurchasesPage() {
  const missing = missingConfig();
  if (missing.length > 0) return <SetupScreen missing={missing} />;

  // Le proxy a déjà vérifié la session avant d'arriver ici.
  const [purchases, people] = await Promise.all([listPurchases(), listRecipients()]);
  // Les achats des Noëls passés partent dans les archives, en bas de page.
  const { current, archives } = splitByChristmas(purchases);
  const groups = groupByRecipient(current, people);
  const totalCents = groups.reduce((sum, group) => sum + group.totalCents, 0);

  return (
    <main className="page with-nav">
      <TopBar />
      <Hero kicker="Ce que j'offre" title="Mes achats" />
      <p className="lead">Visible par toi seul : personne d&apos;autre n&apos;a accès à cette page.</p>

      {/* Toujours visible en haut, même en faisant défiler la page. */}
      <p className="total sticky">
        Total dépensé <strong>{formatCents(totalCents)}</strong>
      </p>

      <AddDialogs recipients={groups.map((group) => group.recipient)} />

      {groups.length === 0 ? (
        <p className="empty">Aucun achat pour l&apos;instant.</p>
      ) : (
        groups.map((group) => (
          <section key={group.recipient} className="group">
            <div className="group-head">
              <h2 className="group-title">
                {group.recipient}
                <AddForButton recipient={group.recipient} />
                <span className="group-meta">
                  {groupCount(group.purchases)}
                  {group.totalCents > 0 ? ` · ${formatCents(group.totalCents)}` : ""}
                </span>
              </h2>
              {/* Seule une personne sans cadeau se retire : aucun achat ne se perd. */}
              {group.purchases.length === 0 ? (
                <form action={removeRecipientAction}>
                  <input type="hidden" name="name" value={group.recipient} />
                  <Submit className="link-btn danger" pending="…">
                    Retirer
                  </Submit>
                </form>
              ) : null}
            </div>
            {group.purchases.length === 0 ? (
              <p className="empty">Pas de cadeau encore trouvé.</p>
            ) : (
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
                      {purchase.idea ? <span className="tag idea">Idée</span> : null}
                      {purchase.giftCard ? <span className="tag">Carte cadeau</span> : null}
                      {purchase.link ? (
                        <a className="card-meta" href={purchase.link} target="_blank" rel="noopener noreferrer">
                          Voir le lien
                        </a>
                      ) : null}
                    </div>
                    <div className="card-actions">
                      {purchase.idea ? (
                        <form action={markBoughtAction}>
                          <input type="hidden" name="id" value={purchase.id} />
                          <Submit className="link-btn" pending="…">
                            Je l&apos;ai acheté
                          </Submit>
                        </form>
                      ) : null}
                      <Link href={`/ma-liste/achats/modifier/${purchase.id}`} className="link-btn">
                        Modifier
                      </Link>
                      <form action={deletePurchaseAction}>
                        <input type="hidden" name="id" value={purchase.id} />
                        <Submit className="link-btn danger" pending="…">
                          Retirer
                        </Submit>
                      </form>
                    </div>
                  </li>
                );
              })}
            </ul>
            )}
          </section>
        ))
      )}

      {archives.length > 0 ? (
        <section className="group">
          <h2 className="group-title">Archives</h2>
          <ul className="archive-links">
            {archives.map((archive) => (
              <li key={archive.year}>
                <Link href={`/ma-liste/achats/noel/${archive.year}`} className="panel archive-link">
                  <span className="card-title">Noël {archive.year}</span>
                  <span className="card-meta">
                    {plural(archive.purchases.length, "cadeau", "cadeaux")} · {formatCents(archive.totalCents)}
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        </section>
      ) : null}

      <OwnerNav active="achats" />
    </main>
  );
}
