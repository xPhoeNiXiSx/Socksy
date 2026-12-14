import { notFound } from "next/navigation";

import { getPurchase, groupByRecipient, listPurchases, listRecipients } from "@/lib/purchases";

import { Hero } from "../../../../ui/hero";
import { SetupScreen, missingConfig } from "../../../../ui/setup";
import { TopBar } from "../../../../ui/topbar";
import { EditPurchaseForm } from "../../purchase-form";

export const dynamic = "force-dynamic";

/** Un identifiant d'achat est un uuid : tout le reste mène à la page introuvable. */
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export default async function EditPurchasePage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const missing = missingConfig();
  if (missing.length > 0) return <SetupScreen missing={missing} />;

  // Le proxy a déjà vérifié la session avant d'arriver ici.
  const { id } = await params;
  const purchase = UUID.test(id) ? await getPurchase(id) : null;
  if (!purchase) notFound();
  const [purchases, people] = await Promise.all([listPurchases(), listRecipients()]);
  const recipients = groupByRecipient(purchases, people).map((group) => group.recipient);

  return (
    <main className="page">
      <TopBar />
      <Hero kicker={`Pour ${purchase.recipient}`} title={purchase.title} />
      {purchase.imageUrl ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img className="wish-photo" src={purchase.imageUrl} alt="" referrerPolicy="no-referrer" />
      ) : null}
      <EditPurchaseForm purchase={purchase} recipients={recipients} />
    </main>
  );
}
