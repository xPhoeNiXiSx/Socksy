import Link from "next/link";

import { formatCents } from "@/lib/money";
import { groupByRecipient, listPurchases, listRecipients } from "@/lib/purchases";

import { Hero } from "../../ui/hero";
import { OwnerNav } from "../../ui/owner-nav";
import { SetupScreen, missingConfig } from "../../ui/setup";
import { Submit } from "../../ui/submit";
import { TopBar } from "../../ui/topbar";
import { wishMeta } from "../../ui/wish-details";
import { Chevron } from "../../ui/chevron";
import {
  addRecipientAction,
  deletePurchaseAction,
  markBoughtAction,
  removeRecipientAction,
} from "./actions";
import { PurchaseForm } from "./purchase-form";

export const dynamic = "force-dynamic";

function plural(count: number, word: string): string {
  return `${count} ${word}${count > 1 ? "s" : ""}`;
}

/** « 2 cadeaux · 1 idée » : ce qui est acheté, puis les idées. */
function groupCount(purchases: { idea: boolean }[]): string {
  const ideas = purchases.filter((purchase) => purchase.idea).length;
  const bought = purchases.length - ideas;
  return [bought ? plural(bought, "cadeau") : "", ideas ? plural(ideas, "idée") : ""]
    .filter(Boolean)
    .join(" · ");
}

export default async function PurchasesPage({
  searchParams,
}: {
  searchParams: Promise<{ pour?: string | string[] }>;
}) {
  const missing = missingConfig();
  if (missing.length > 0) return <SetupScreen missing={missing} />;

  // Le proxy a déjà vérifié la session avant d'arriver ici.
  const [purchases, people] = await Promise.all([listPurchases(), listRecipients()]);
  const groups = groupByRecipient(purchases, people);
  // « + » d'un groupe : le formulaire d'ajout s'ouvre pour cette personne.
  const pour = (await searchParams).pour;
  const preset = (typeof pour === "string" ? pour.trim().slice(0, 40) : "") || undefined;
  const totalCents = groups.reduce((sum, group) => sum + group.totalCents, 0);

  return (
    <main className="page with-nav">
      <TopBar />
      <Hero kicker="Ce que j'offre" title="Mes achats" />
      <p className="lead">Visible par toi seul : personne d&apos;autre n&apos;a accès à cette page.</p>

      <PurchaseForm recipients={groups.map((group) => group.recipient)} recipient={preset} />

      <details className="panel">
        <summary>
          <span>Ajouter une personne</span>
          <Chevron />
        </summary>
        <form action={addRecipientAction} className="inline-form">
          <input name="name" required maxLength={40} placeholder="Prénom" autoComplete="off" aria-label="Prénom" />
          <Submit className="btn" pending="…">
            Ajouter
          </Submit>
        </form>
      </details>

      {groups.length === 0 ? (
        <p className="empty">Aucun achat pour l&apos;instant.</p>
      ) : (
        groups.map((group) => (
          <section key={group.recipient} className="group">
            <div className="group-head">
              <h2 className="group-title">
                {group.recipient}
                <Link
                  href={`/ma-liste/achats?pour=${encodeURIComponent(group.recipient)}#ajouter-achat`}
                  className="add-for"
                  aria-label={`Ajouter un cadeau pour ${group.recipient}`}
                >
                  +
                </Link>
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

      {totalCents > 0 ? (
        <p className="total">
          Total <strong>{formatCents(totalCents)}</strong>
        </p>
      ) : null}

      <OwnerNav active="achats" />
    </main>
  );
}
