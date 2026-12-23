import type { GiftFields } from "@/lib/gift-form";
import { christmasOf } from "@/lib/countdown";
import { query } from "@/lib/db";

/** Un cadeau acheté pour quelqu'un de la famille. */
export type Purchase = GiftFields & {
  id: string;
  recipient: string;
  /** Réglé avec une carte cadeau. */
  giftCard: boolean;
  /** Simple idée, pas encore achetée : ne compte pas dans les totaux. */
  idea: boolean;
  /** Date d'ajout (ou d'achat, pour une idée devenue achat). */
  createdAt: Date;
};

export type PurchaseInput = Omit<Purchase, "id" | "createdAt">;

/** Les cadeaux d'une même personne, et ce qu'ont coûté ceux déjà achetés. */
export type RecipientGroup = {
  recipient: string;
  purchases: Purchase[];
  totalCents: number;
};

type PurchaseRow = {
  id: string;
  recipient: string;
  title: string;
  link: string | null;
  price_cents: number | null;
  note: string | null;
  image_url: string | null;
  gift_card: boolean;
  idea: boolean;
  created_at: Date | string;
};

const COLUMNS =
  "id, recipient, title, link, price_cents, note, image_url, gift_card, idea, created_at";

function toPurchase(row: PurchaseRow): Purchase {
  return {
    id: row.id,
    recipient: row.recipient,
    title: row.title,
    link: row.link,
    priceCents: row.price_cents,
    note: row.note,
    imageUrl: row.image_url,
    giftCard: row.gift_card,
    idea: row.idea,
    createdAt: new Date(row.created_at),
  };
}

export async function listPurchases(): Promise<Purchase[]> {
  const rows = await query<PurchaseRow>(
    `select ${COLUMNS} from purchases order by created_at, id`,
  );
  return rows.map(toPurchase);
}

export async function getPurchase(id: string): Promise<Purchase | null> {
  const rows = await query<PurchaseRow>(`select ${COLUMNS} from purchases where id = $1`, [id]);
  return rows[0] ? toPurchase(rows[0]) : null;
}

export async function createPurchase(input: PurchaseInput): Promise<Purchase> {
  const [row] = await query<PurchaseRow>(
    `insert into purchases (recipient, title, link, price_cents, note, image_url, gift_card, idea)
     values ($1, $2, $3, $4, $5, $6, $7, $8)
     returning ${COLUMNS}`,
    [
      input.recipient.trim(),
      input.title.trim(),
      input.link,
      input.priceCents,
      input.note,
      input.imageUrl,
      input.giftCard,
      input.idea,
    ],
  );
  return toPurchase(row);
}

/**
 * Remplace le contenu d'un achat. Renvoie l'adresse de la photo d'avant,
 * pour la ranger si elle a changé ; `undefined` si l'achat n'existe plus.
 */
export async function updatePurchase(
  id: string,
  input: PurchaseInput,
): Promise<{ previousImageUrl: string | null } | undefined> {
  const rows = await query<{ previous_image_url: string | null }>(
    `update purchases p
        set recipient = $2, title = $3, link = $4, price_cents = $5, note = $6, image_url = $7,
            gift_card = $8, idea = $9
       from (select id, image_url from purchases where id = $1) before
      where p.id = before.id
      returning before.image_url as previous_image_url`,
    [
      id,
      input.recipient.trim(),
      input.title.trim(),
      input.link,
      input.priceCents,
      input.note,
      input.imageUrl,
      input.giftCard,
      input.idea,
    ],
  );
  return rows[0] ? { previousImageUrl: rows[0].previous_image_url } : undefined;
}

/** Supprime l'achat et renvoie l'adresse de sa photo, pour la ranger aussi. */
/** L'idée devient un achat. Renvoie faux si elle n'existe plus. */
export async function markBought(id: string): Promise<boolean> {
  const rows = await query<{ id: string }>(
    // L'achat date d'aujourd'hui : il compte pour le Noël en cours.
    "update purchases set idea = false, created_at = now() where id = $1 returning id",
    [id],
  );
  return rows.length > 0;
}

/** Les achats d'un Noël passé, rangés dans ses archives. */
export type ChristmasArchive = { year: number; purchases: Purchase[]; totalCents: number };

/**
 * Sépare les achats du Noël en cours de ceux des Noëls passés. Les idées,
 * jamais achetées, restent toujours dans le Noël en cours.
 */
export function splitByChristmas(
  purchases: Purchase[],
  now: Date = new Date(),
): { current: Purchase[]; archives: ChristmasArchive[] } {
  const thisChristmas = christmasOf(now);
  const current: Purchase[] = [];
  const archives = new Map<number, ChristmasArchive>();
  for (const purchase of purchases) {
    const year = christmasOf(purchase.createdAt);
    if (purchase.idea || year >= thisChristmas) {
      current.push(purchase);
      continue;
    }
    const archive = archives.get(year) ?? { year, purchases: [], totalCents: 0 };
    archive.purchases.push(purchase);
    archive.totalCents += purchase.priceCents ?? 0;
    archives.set(year, archive);
  }
  return { current, archives: [...archives.values()].sort((a, b) => b.year - a.year) };
}

/** Les personnes notées sans cadeau, pour afficher leur groupe vide. */
export async function listRecipients(): Promise<string[]> {
  const rows = await query<{ name: string }>("select name from recipients order by created_at, name");
  return rows.map((row) => row.name);
}

/** Note une personne d'avance, sans doublon de casse. */
export async function addRecipient(name: string): Promise<void> {
  const clean = name.trim().replace(/\s+/g, " ");
  if (!clean) return;
  await query(
    `insert into recipients (name)
     select $1::text
      where not exists (select 1 from recipients where lower(name) = lower($1::text))`,
    [clean],
  );
}

/** Oublie une personne notée d'avance. Ses achats, s'il y en a, ne bougent pas. */
export async function removeRecipient(name: string): Promise<void> {
  await query("delete from recipients where lower(btrim(name)) = lower(btrim($1))", [name]);
}

export async function deletePurchase(id: string): Promise<string | null> {
  const rows = await query<{ image_url: string | null }>(
    `delete from purchases where id = $1 returning image_url`,
    [id],
  );
  return rows[0]?.image_url ?? null;
}

/** Le prénom ramené à sa forme comparable : « maman » et « Maman » vont ensemble. */
function recipientKey(name: string): string {
  return name.trim().toLocaleLowerCase("fr").replace(/\s+/g, " ");
}

/**
 * Regroupe les achats par personne, dans l'ordre alphabétique. Le prénom
 * affiché est celui du premier achat saisi pour cette personne.
 */
export function groupByRecipient(purchases: Purchase[], people: string[] = []): RecipientGroup[] {
  const groups = new Map<string, RecipientGroup>();
  // Les personnes notées d'avance ont leur groupe, même vide.
  for (const name of people) {
    const key = recipientKey(name);
    if (!groups.has(key)) groups.set(key, { recipient: name.trim(), purchases: [], totalCents: 0 });
  }
  for (const purchase of purchases) {
    const key = recipientKey(purchase.recipient);
    const group = groups.get(key) ?? { recipient: purchase.recipient.trim(), purchases: [], totalCents: 0 };
    group.purchases.push(purchase);
    if (!purchase.idea) group.totalCents += purchase.priceCents ?? 0;
    groups.set(key, group);
  }
  // Dans chaque groupe, les idées passent après les cadeaux achetés.
  for (const group of groups.values()) {
    group.purchases.sort((a, b) => Number(a.idea) - Number(b.idea));
  }
  return [...groups.values()].sort((a, b) =>
    a.recipient.localeCompare(b.recipient, "fr", { sensitivity: "base" }),
  );
}
