/**
 * Vérifie la couche données contre un vrai Postgres, en mémoire (PGlite).
 * Le schéma et les requêtes exécutés ici sont exactement ceux de production :
 * seul le pilote change, via `setQueryRunner`.
 *
 *   npm test
 */

import assert from "node:assert/strict";

import { PGlite } from "@electric-sql/pglite";

import { christmasOf, daysUntilChristmas, isChristmasSeason } from "../lib/countdown";
import { setQueryRunner } from "../lib/db";
import {
  deleteStoredImage,
  extractImage,
  readStoredImage,
  storeImage,
  storedImageId,
} from "../lib/images";
import { formatCents, formatEurosInput, parseEuros } from "../lib/money";
import {
  createPurchase,
  deletePurchase,
  getPurchase,
  groupByRecipient,
  listRecipients,
  addRecipient,
  removeRecipient,
  markBought,
  splitByChristmas,
  listPurchases,
  updatePurchase,
} from "../lib/purchases";
import { SCHEMA_STATEMENTS } from "../lib/schema";
import { newToken, safeEquals, verifyToken } from "../lib/session";
import {
  cancelReservation,
  createWish,
  deleteWish,
  getWish,
  updateWish,
  listWishes,
  listWishesForGuest,
  normalizeLink,
  parsePriority,
  parseWishSort,
  reserveWish,
  sortWishes,
} from "../lib/wishes";

async function main() {
  const db = new PGlite();

  // Base laissée par la version à comptes : table `users` et colonne
  // `owner_id`. Le schéma actuel doit s'appliquer par-dessus sans erreur, et
  // les envies déjà saisies doivent rester visibles.
  await db.query(`create table users (id uuid primary key default gen_random_uuid(), name text not null)`);
  await db.query(`create table wishes (
    id uuid primary key default gen_random_uuid(),
    title text not null check (length(btrim(title)) > 0),
    link text, price_cents integer check (price_cents >= 0), note text,
    created_at timestamptz not null default now(),
    owner_id uuid references users(id) on delete cascade)`);
  const [{ id: ownerId }] = (
    await db.query<{ id: string }>(`insert into users (name) values ('Moi') returning id`)
  ).rows;
  await db.query(`insert into wishes (title, owner_id) values ('Envie déjà saisie', $1)`, [ownerId]);

  setQueryRunner(async <T>(text: string, params: unknown[] = []) =>
    (await db.query<T>(text, params)).rows,
  );

  // Le schéma se rejoue sans erreur sur une base déjà à jour.
  for (const statement of SCHEMA_STATEMENTS) await db.query(statement);
  for (const statement of SCHEMA_STATEMENTS) await db.query(statement);

  assert.deepEqual((await listWishes()).map((w) => w.title), [
    "Envie déjà saisie",
    "Petite poêle à œufs",
    "BD Instinct d'Inoxtag – tome 3",
  ]);
  await db.query(`delete from wishes`);

  // --- Envies ----------------------------------------------------------------
  const pull = await createWish({
    title: "  Un pull  ",
    link: "https://exemple.fr/pull",
    priceCents: 4990,
    note: "Taille M",
    imageUrl: "https://exemple.fr/pull.jpg",
    priority: 3,
  });
  assert.equal(pull.title, "Un pull");
  assert.equal(pull.priceCents, 4990);
  assert.equal(pull.imageUrl, "https://exemple.fr/pull.jpg");
  assert.equal(pull.priority, 3);
  // La base refuse une priorité hors des trois niveaux.
  await assert.rejects(
    createWish({ title: "x", link: null, priceCents: null, note: null, imageUrl: null, priority: 4 as 3 }),
  );
  const livre = await createWish({ title: "Un livre", link: null, priceCents: null, note: null, imageUrl: null, priority: 2 });
  assert.deepEqual((await listWishes()).map((w) => w.title), ["Un pull", "Un livre"]);

  await assert.rejects(createWish({ title: " ", link: null, priceCents: null, note: null, imageUrl: null, priority: 2 }));
  await assert.rejects(createWish({ title: "x", link: null, priceCents: -1, note: null, imageUrl: null, priority: 2 }));

  // --- Modification ---------------------------------------------------------
  assert.deepEqual(
    await updateWish(livre.id, {
      title: " Un roman ",
      link: "https://exemple.fr/roman",
      priceCents: 2290,
      note: "Policier",
      imageUrl: "https://exemple.fr/roman.jpg",
      priority: 1,
    }),
    { previousImageUrl: null },
  );
  assert.deepEqual(await getWish(livre.id), {
    id: livre.id,
    title: "Un roman",
    link: "https://exemple.fr/roman",
    priceCents: 2290,
    note: "Policier",
    imageUrl: "https://exemple.fr/roman.jpg",
    priority: 1,
  });
  // La photo d'avant revient, pour être rangée si elle a changé.
  assert.deepEqual(
    await updateWish(livre.id, { title: "Un livre", link: null, priceCents: null, note: null, imageUrl: null, priority: 2 }),
    { previousImageUrl: "https://exemple.fr/roman.jpg" },
  );
  assert.equal(
    await updateWish("00000000-0000-0000-0000-000000000000", {
      title: "x", link: null, priceCents: null, note: null, imageUrl: null, priority: 2,
    }),
    undefined,
  );
  assert.equal(await getWish("00000000-0000-0000-0000-000000000000"), null);

  // --- Réservations ----------------------------------------------------------
  const julie = "julie";
  const marc = "marc";
  assert.equal(await reserveWish({ wishId: pull.id, guestId: julie, guestName: "Julie" }), true);
  // Déjà prise : refusée, et la première réservation tient.
  assert.equal(await reserveWish({ wishId: pull.id, guestId: marc, guestName: "Marc" }), false);
  // Une envie inconnue est refusée.
  assert.equal(
    await reserveWish({
      wishId: "00000000-0000-0000-0000-000000000000",
      guestId: marc,
      guestName: "Marc",
    }),
    false,
  );

  const seenByMarc = await listWishesForGuest(marc);
  assert.deepEqual(
    seenByMarc.map((w) => [w.title, w.reservedBy, w.mine]),
    [["Un pull", "Julie", false], ["Un livre", null, false]],
  );
  assert.equal((await listWishesForGuest(julie))[0].mine, true);
  // Une seule envie, pour la page d'un cadeau.
  assert.deepEqual(
    (await listWishesForGuest(julie, pull.id)).map((w) => [w.title, w.reservedBy, w.mine]),
    [["Un pull", "Julie", true]],
  );
  assert.deepEqual(await listWishesForGuest(julie, "00000000-0000-0000-0000-000000000000"), []);
  assert.equal((await listWishesForGuest(null))[0].mine, false);

  // La vue du propriétaire ne porte aucune trace des réservations.
  for (const wish of await listWishes()) {
    assert.equal("reservedBy" in wish, false);
  }

  // Seule Julie peut annuler sa réservation.
  await cancelReservation(pull.id, marc);
  assert.equal((await listWishesForGuest(julie))[0].reservedBy, "Julie");
  await cancelReservation(pull.id, julie);
  assert.equal((await listWishesForGuest(julie))[0].reservedBy, null);

  // Supprimer une envie emporte sa réservation.
  await reserveWish({ wishId: livre.id, guestId: julie, guestName: "Julie" });
  assert.equal(await deleteWish(livre.id), null);
  assert.deepEqual((await db.query(`select * from reservations`)).rows, []);
  // La suppression rend l'adresse de la photo, pour la ranger aussi.
  assert.equal(await deleteWish(pull.id), "https://exemple.fr/pull.jpg");
  assert.equal(await deleteWish(pull.id), null);

  // --- Photos depuis la page du lien ----------------------------------------
  const page = "https://boutique.fr/produits/pull?ref=1";
  assert.equal(
    extractImage(`<head><meta property="og:image" content="/img/pull.jpg?w=800&amp;h=800"></head>`, page),
    "https://boutique.fr/img/pull.jpg?w=800&h=800",
  );
  // Attributs dans l'autre ordre, guillemets simples, et préférence à og:image.
  assert.equal(
    extractImage(
      `<meta content='https://cdn.fr/tw.jpg' name='twitter:image'><meta content="https://cdn.fr/og.jpg" property="og:image">`,
      page,
    ),
    "https://cdn.fr/og.jpg",
  );
  assert.equal(extractImage(`<link rel="image_src" href="//cdn.fr/old.png">`, page), "https://cdn.fr/old.png");
  assert.equal(extractImage(`<meta property="og:image" content="javascript:alert(1)">`, page), null);
  assert.equal(extractImage(`<html><head><title>Rien</title></head></html>`, page), null);

  // --- Photos hébergées dans la base -----------------------------------------
  const bytes = new Uint8Array([0xff, 0xd8, 0xff, 0x00, 0x10, 0x80]);
  const stored = await storeImage(new File([bytes], "photo.jpg", { type: "image/jpeg" }));
  const storedId = storedImageId(stored);
  assert.ok(storedId);
  assert.equal(storedImageId("https://exemple.fr/images/x"), null);
  assert.equal(storedImageId("/images/pas-un-uuid"), null);
  const read = await readStoredImage(storedId);
  assert.equal(read?.contentType, "image/jpeg");
  assert.deepEqual(new Uint8Array(read?.bytes ?? []), bytes);
  await deleteStoredImage("https://exemple.fr/pull.jpg"); // sans effet
  await deleteStoredImage(stored);
  assert.equal(await readStoredImage(storedId), null);

  // --- Mes achats ------------------------------------------------------------
  // L'achat ajouté depuis le code n'est posé qu'une fois, même après suppression.
  const seeded = await listPurchases();
  assert.deepEqual(seeded.map((p) => [p.recipient, p.title, p.priceCents]), [
    ["Anaïs", "Livre énigme – Qui est le meurtrier ?", 1800],
    ["Papa", "Voiture Lego", 1500],
    ["Maël", "Voiture Lego", 500],
    ["Maël", "2 Power Rangers", 2200],
    ["Nicolas", "Livre de cuisine du terroir", 3500],
    ["Anaïs", "Boucles d'oreilles créoles dorées", null],
    ["Maël", "BD Boule et Bill – tome 2", 1300],
    ["Maël", "Livre de lecture", 1300],
    ["Arthur", "Chaussette de Noël", 600],
    ["Maman et Papa", "Bombes de bain", 3500],
    ["Nicolas", "Livre sur les champignons", null],
    ["Nicolas", "Livre sur les couteaux", null],
  ]);
  assert.deepEqual(seeded.map((p) => p.giftCard), [false, false, false, true, false, false, false, false, false, false, false, false]);
  assert.deepEqual(seeded.map((p) => p.idea), [false, false, false, false, false, true, false, false, false, false, true, true]);
  for (const purchase of seeded) await deletePurchase(purchase.id);
  for (const statement of SCHEMA_STATEMENTS) await db.query(statement);
  assert.deepEqual(await listPurchases(), []);

  const gift = (recipient: string, title: string, priceCents: number | null) => ({
    recipient, title, link: null, priceCents, note: null, imageUrl: null, giftCard: false, idea: false,
  });
  const pullMaman = await createPurchase(gift(" Maman ", "Pull", 5900));
  await createPurchase(gift("Léa", "Puzzle", 3000));
  await createPurchase(gift("maman", "Bougie", 2600));
  await createPurchase(gift("Éric", "Livre", null));
  const ideeMaman = await createPurchase({ ...gift("Maman", "Parfum", 4000), idea: true });
  assert.equal(pullMaman.recipient, "Maman");
  await assert.rejects(createPurchase(gift(" ", "x", null)));
  await assert.rejects(createPurchase(gift("x", "x", -1)));

  // Regroupés par personne, sans tenir compte de la casse, par ordre alphabétique.
  assert.deepEqual(
    groupByRecipient(await listPurchases()).map((g) => [
      g.recipient,
      g.purchases.map((p) => p.title),
      g.totalCents,
    ]),
    [
      ["Éric", ["Livre"], 0],
      ["Léa", ["Puzzle"], 3000],
      // L'idée passe en dernier et ne compte pas dans le total.
      ["Maman", ["Pull", "Bougie", "Parfum"], 8500],
    ],
  );

  assert.deepEqual(
    await updatePurchase(pullMaman.id, { ...gift("Maman", "Pull bleu", 6100), imageUrl: "https://exemple.fr/p.jpg" }),
    { previousImageUrl: null },
  );
  assert.equal((await getPurchase(pullMaman.id))?.title, "Pull bleu");
  await updatePurchase(pullMaman.id, { ...gift("Maman", "Pull bleu", 6100), giftCard: true, imageUrl: "https://exemple.fr/p.jpg" });
  assert.equal((await getPurchase(pullMaman.id))?.giftCard, true);
  assert.equal(await markBought(ideeMaman.id), true);
  assert.equal((await getPurchase(ideeMaman.id))?.idea, false);
  await deletePurchase(ideeMaman.id);
  assert.equal(await markBought(ideeMaman.id), false);
  assert.equal(await deletePurchase(pullMaman.id), "https://exemple.fr/p.jpg");
  assert.equal(await getPurchase(pullMaman.id), null);
  assert.equal(await updatePurchase(pullMaman.id, gift("x", "x", null)), undefined);

  // Une personne notée d'avance a son groupe, vide, sans doublon de casse.
  assert.deepEqual(await listRecipients(), ["Arthur"]);
  await addRecipient("  Léon  ");
  await addRecipient("léon");
  await addRecipient(" ");
  assert.deepEqual(await listRecipients(), ["Arthur", "Léon"]);
  await removeRecipient("LÉON");
  assert.deepEqual(await listRecipients(), ["Arthur"]);
  assert.deepEqual(
    groupByRecipient(await listPurchases(), ["Arthur", "léa"]).map((g) => [g.recipient, g.purchases.length]),
    [["Arthur", 0], ["Éric", 1], ["léa", 1], ["maman", 1]],
  );

  // Les achats n'apparaissent jamais dans la liste d'envies.
  assert.equal((await listWishesForGuest(null)).some((w) => w.title === "Puzzle"), false);

  // --- Tri ------------------------------------------------------------------
  const w = (title: string, priceCents: number | null, priority: 1 | 2 | 3 = 2) => ({
    id: title, title, link: null, priceCents, note: null, imageUrl: null, priority,
  });
  const mixed = [w("a", 3000, 1), w("b", null, 3), w("c", 1200), w("d", 3000, 3), w("e", null)];
  assert.deepEqual(sortWishes(mixed, "prix").map((x) => x.title), ["c", "a", "d", "b", "e"]);
  assert.deepEqual(sortWishes(mixed, "preference").map((x) => x.title), ["b", "d", "c", "e", "a"]);
  assert.equal(parseWishSort("preference"), "preference");
  assert.equal(parsePriority("3"), 3);
  assert.equal(parsePriority("1"), 1);
  assert.equal(parsePriority(""), 2);
  assert.equal(parsePriority("9"), 2);
  assert.deepEqual(sortWishes(mixed, "ajout").map((x) => x.title), ["a", "b", "c", "d", "e"]);
  assert.deepEqual(mixed.map((x) => x.title), ["a", "b", "c", "d", "e"]); // intact
  assert.equal(parseWishSort("prix"), "prix");
  assert.equal(parseWishSort("ajout"), "ajout");
  assert.equal(parseWishSort(undefined), "preference");
  assert.equal(parseWishSort("defaut"), "preference");
  assert.equal(parseWishSort(["prix", "x"]), "preference");

  // --- Montants, liens, compte à rebours ------------------------------------
  assert.equal(parseEuros("24,90"), 2490);
  assert.equal(parseEuros("12 €"), 1200);
  assert.equal(parseEuros("0.1"), 10);
  assert.equal(parseEuros(""), null);
  assert.equal(parseEuros("abc"), undefined);
  assert.equal(parseEuros("1,234"), undefined);
  assert.match(formatCents(2490), /24,90/);
  assert.equal(formatEurosInput(4990), "49,90");
  assert.equal(formatEurosInput(1200), "12");
  assert.equal(formatEurosInput(5), "0,05");
  assert.equal(formatEurosInput(null), "");

  assert.equal(normalizeLink("exemple.fr"), "https://exemple.fr/");
  assert.equal(normalizeLink(""), null);
  assert.equal(normalizeLink("javascript:alert(1)"), undefined);

  assert.equal(daysUntilChristmas(new Date("2026-12-24T23:30:00Z")), 0); // 23 h 30 UTC le 24 = déjà le 25 à Paris.
  assert.equal(daysUntilChristmas(new Date("2026-12-24T12:00:00Z")), 1);
  assert.equal(daysUntilChristmas(new Date("2026-10-24T12:00:00Z")), 62);
  assert.equal(daysUntilChristmas(new Date("2026-12-26T12:00:00Z")), 364);

  // Saison de Noël : du 1er novembre au 25 décembre, à l'heure de Paris.
  assert.equal(isChristmasSeason(new Date("2026-10-31T23:30:00Z")), true); // 1er nov. à Paris (UTC+1)
  assert.equal(isChristmasSeason(new Date("2026-10-31T12:00:00Z")), false);
  assert.equal(isChristmasSeason(new Date("2026-12-25T12:00:00Z")), true);
  assert.equal(isChristmasSeason(new Date("2026-12-25T23:30:00Z")), false); // 26 déc. à Paris
  assert.equal(isChristmasSeason(new Date("2027-06-15T12:00:00Z")), false);
  assert.equal(christmasOf(new Date("2026-12-25T12:00:00Z")), 2026);
  assert.equal(christmasOf(new Date("2026-12-25T23:30:00Z")), 2027);
  assert.equal(christmasOf(new Date("2027-03-01T12:00:00Z")), 2027);

  // Les achats d'un Noël passé partent aux archives ; les idées restent.
  const achat = (title: string, date: string, idea = false, priceCents: number | null = 1000) => ({
    id: title, recipient: "Léa", title, link: null, priceCents, note: null, imageUrl: null,
    giftCard: false, idea, createdAt: new Date(date),
  });
  const split = splitByChristmas(
    [
      achat("Livre", "2026-12-10T12:00:00Z"),
      achat("Idée", "2026-12-10T12:00:00Z", true, null),
      achat("Puzzle", "2027-01-05T12:00:00Z"),
      achat("Vieux", "2025-12-01T12:00:00Z", false, 500),
    ],
    new Date("2027-01-10T12:00:00Z"),
  );
  assert.deepEqual(split.current.map((p) => p.title), ["Idée", "Puzzle"]);
  assert.deepEqual(
    split.archives.map((a) => [a.year, a.purchases.map((p) => p.title), a.totalCents]),
    [[2026, ["Livre"], 1000], [2025, ["Vieux"], 500]],
  );

  // --- Session ---------------------------------------------------------------
  process.env.AUTH_SECRET = "secret-de-test";
  const token = await newToken();
  assert.equal(await verifyToken(token), true);
  assert.equal(await verifyToken(`${token}x`), false);
  assert.equal(await verifyToken(undefined), false);
  assert.equal(safeEquals("abc", "abd"), false);

  console.log("Tous les tests passent.");
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
