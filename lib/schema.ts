/**
 * Schéma de Socksy — source unique de vérité.
 *
 * Il vit dans le code pour que l'application l'applique elle-même depuis une
 * fonction serveur (voir `ensureSchema`) : personne n'a à ouvrir un éditeur
 * SQL, ni au premier déploiement ni aux évolutions suivantes.
 *
 * Règle à tenir : chaque instruction doit être rejouable sans erreur sur une
 * base déjà à jour. `if not exists` partout, jamais de `drop`.
 *
 * Une version intermédiaire a connu des comptes par membre de la famille : sa
 * table `users` et la colonne `wishes.owner_id` peuvent subsister en base.
 * Elles ne sont plus lues.
 */
export const SCHEMA_STATEMENTS: string[] = [
  `create table if not exists wishes (
     id          uuid primary key default gen_random_uuid(),
     title       text not null check (length(btrim(title)) > 0),
     link        text,
     -- Prix indicatif en centimes d'euro : jamais d'argent en flottant.
     price_cents integer check (price_cents >= 0),
     note        text,
     created_at  timestamptz not null default now()
   )`,

  // Photo de l'envie : récupérée sur la page du lien, ou envoyée à la main
  // (stockée alors dans Vercel Blob). Toujours une adresse http(s).
  `alter table wishes add column if not exists image_url text`,

  // Priorité de l'envie : 3 = très envie, 2 = envie, 1 = si tu veux. Les
  // envies d'avant la priorité prennent le niveau du milieu.
  `alter table wishes
     add column if not exists priority smallint not null default 2
     check (priority between 1 and 3)`,

  // Une réservation au plus par envie. Le propriétaire de la liste ne la lit
  // jamais : seules les requêtes de la vue invité joignent cette table.
  `create table if not exists reservations (
     wish_id    uuid primary key references wishes(id) on delete cascade,
     -- Identifiant de l'invité, gardé en cookie : c'est ce qui lui permet,
     -- à lui seul, d'annuler sa réservation.
     guest_id   text not null,
     guest_name text not null check (length(btrim(guest_name)) > 0),
     created_at timestamptz not null default now()
   )`,

  // Les cadeaux que le propriétaire a achetés pour les autres. Page privée :
  // rien ici n'est jamais montré aux invités.
  `create table if not exists purchases (
     id          uuid primary key default gen_random_uuid(),
     -- Pour qui : un prénom libre, qui sert aussi à regrouper la page.
     recipient   text not null check (length(btrim(recipient)) > 0),
     title       text not null check (length(btrim(title)) > 0),
     link        text,
     -- Prix payé, en centimes d'euro.
     price_cents integer check (price_cents >= 0),
     note        text,
     image_url   text,
     created_at  timestamptz not null default now()
   )`,

  // Photos envoyées depuis l'application, stockées dans la base elle-même :
  // rien d'autre à configurer. Le navigateur les réduit avant l'envoi
  // (1200 px, JPEG), d'où des tailles de quelques centaines de Ko.
  // Servies par la route /images/<id>.
  `create table if not exists images (
     id           uuid primary key default gen_random_uuid(),
     content_type text not null,
     -- En base64 : le pilote HTTP de Neon transporte du texte sans détour.
     data         text not null,
     created_at   timestamptz not null default now()
   )`,

  // Achat réglé avec une carte cadeau : une étiquette sur la carte.
  `alter table purchases
     add column if not exists gift_card boolean not null default false`,

  // Registre des ajouts de données faits depuis le code : chacun n'est joué
  // qu'une fois, même si l'élément est supprimé ensuite dans l'application.
  `create table if not exists data_migrations (
     id         text primary key,
     applied_at timestamptz not null default now()
   )`,

  `with first_run as (
     insert into data_migrations (id) values ('2026-11-30-achat-anais-livre-enigme')
     on conflict (id) do nothing
     returning id
   )
   insert into purchases (recipient, title, price_cents, note)
   select 'Anaïs', 'Livre énigme – Qui est le meurtrier ?', 1800, 'Acheté sur Amazon'
     from first_run`,

  `with first_run as (
     insert into data_migrations (id) values ('2026-12-07-achats-voitures-lego')
     on conflict (id) do nothing
     returning id
   )
   insert into purchases (recipient, title, price_cents, created_at)
   select recipient, 'Voiture Lego', price_cents, now() + seq * interval '1 millisecond'
     from first_run,
          (values ('Papa', 1500, 1), ('Neveu', 500, 2)) as gifts (recipient, price_cents, seq)`,

  `with first_run as (
     insert into data_migrations (id) values ('2026-12-10-achat-power-rangers')
     on conflict (id) do nothing
     returning id
   )
   insert into purchases (recipient, title, price_cents, gift_card, created_at)
   select 'Neveu', '2 Power Rangers', 2200, true, now() + interval '3 milliseconds'
     from first_run`,

  // Idée de cadeau, pas encore achetée : hors des totaux.
  `alter table purchases
     add column if not exists idea boolean not null default false`,

  `with first_run as (
     insert into data_migrations (id) values ('2026-12-11-idee-livre-cuisine-nicolas')
     on conflict (id) do nothing
     returning id
   )
   insert into purchases (recipient, title, idea, created_at)
   select 'Nicolas', 'Livre de cuisine du terroir', true, now() + interval '4 milliseconds'
     from first_run`,

  `with first_run as (
     insert into data_migrations (id) values ('2026-12-11-idee-creoles-anais')
     on conflict (id) do nothing
     returning id
   )
   insert into purchases (recipient, title, idea, created_at)
   select 'Anaïs', 'Boucles d''oreilles créoles dorées', true, now() + interval '5 milliseconds'
     from first_run`,

  `with first_run as (
     insert into data_migrations (id) values ('2026-12-14-achat-boule-et-bill-mael')
     on conflict (id) do nothing
     returning id
   )
   insert into purchases (recipient, title, price_cents, created_at)
   select 'Maël', 'BD Boule et Bill – tome 2', 1300, now() + interval '6 milliseconds'
     from first_run`,

  `with first_run as (
     insert into data_migrations (id) values ('2026-12-14-achat-livre-lecture-mael')
     on conflict (id) do nothing
     returning id
   )
   insert into purchases (recipient, title, price_cents, created_at)
   select 'Maël', 'Livre de lecture', 1300, now() + interval '7 milliseconds'
     from first_run`,

  // L'idée de livre de cuisine pour Nicolas est achetée, 35 €.
  `with first_run as (
     insert into data_migrations (id) values ('2026-12-14-achat-livre-cuisine-nicolas')
     on conflict (id) do nothing
     returning id
   )
   update purchases set idea = false, price_cents = 3500
     from first_run
    where recipient = 'Nicolas' and title = 'Livre de cuisine du terroir' and idea`,

  // « Neveu » et « Maël » sont la même personne : un seul groupe, Maël.
  `with first_run as (
     insert into data_migrations (id) values ('2026-12-14-neveu-devient-mael')
     on conflict (id) do nothing
     returning id
   )
   update purchases set recipient = 'Maël'
     from first_run
    where lower(trim(recipient)) = 'neveu'`,

  // Personnes à qui l'on pense offrir, même sans cadeau encore : leur
  // groupe s'affiche vide dans « Mes achats ».
  `create table if not exists recipients (
     name       text primary key check (length(btrim(name)) > 0),
     created_at timestamptz not null default now()
   )`,

  `with first_run as (
     insert into data_migrations (id) values ('2026-12-14-groupe-arthur')
     on conflict (id) do nothing
     returning id
   )
   insert into recipients (name)
   select 'Arthur' from first_run
   on conflict (name) do nothing`,

  `with first_run as (
     insert into data_migrations (id) values ('2026-12-14-envies-poele-et-instinct')
     on conflict (id) do nothing
     returning id
   )
   insert into wishes (title, created_at)
   select title, now() + seq * interval '1 millisecond'
     from first_run,
          (values ('Petite poêle à œufs', 1), ('BD Instinct d''Inoxtag – tome 3', 2)) as w (title, seq)`,

  `with first_run as (
     insert into data_migrations (id) values ('2026-12-16-achat-chaussette-arthur')
     on conflict (id) do nothing
     returning id
   )
   insert into purchases (recipient, title, price_cents, created_at)
   select 'Arthur', 'Chaussette de Noël', 600, now() + interval '8 milliseconds'
     from first_run`,

  `with first_run as (
     insert into data_migrations (id) values ('2026-12-21-achat-bombes-de-bain-parents')
     on conflict (id) do nothing
     returning id
   )
   insert into purchases (recipient, title, price_cents, created_at)
   select 'Maman et Papa', 'Bombes de bain', 3500, now() + interval '9 milliseconds'
     from first_run`,

  `with first_run as (
     insert into data_migrations (id) values ('2026-12-21-idees-livres-nicolas')
     on conflict (id) do nothing
     returning id
   )
   insert into purchases (recipient, title, idea, created_at)
   select 'Nicolas', title, true, now() + seq * interval '1 millisecond'
     from first_run,
          (values ('Livre sur les champignons', 10), ('Livre sur les couteaux', 11)) as i (title, seq)`,
];
