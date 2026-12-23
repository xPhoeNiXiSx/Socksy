import { isChristmasSeason } from "@/lib/countdown";

import { Hero } from "./hero";

/**
 * Le bandeau de la liste. Le prénom vient de `OWNER_NAME` (facultatif) :
 * sans lui, le bandeau reste générique.
 */
export function ListHero() {
  const name = process.env.OWNER_NAME?.trim();
  const christmas = isChristmasSeason();
  if (name) return <Hero kicker={christmas ? "La liste de Noël de" : "La liste d'envies de"} title={name} />;
  return <Hero kicker={christmas ? "Noël" : "Mes envies"} title="Ma liste" />;
}
