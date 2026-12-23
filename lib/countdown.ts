/** Année, mois (1-12) et jour d'une date, à l'heure de Paris. */
function parisDate(now: Date): [number, number, number] {
  const [year, month, day] = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Europe/Paris",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  })
    .format(now)
    .split("-")
    .map(Number);
  return [year, month, day];
}

/** Jours restants avant le 25 décembre, à l'heure de Paris. 0 le jour même. */
export function daysUntilChristmas(now: Date = new Date()): number {
  const [year, month, day] = parisDate(now);
  const today = Date.UTC(year, month - 1, day);
  let christmas = Date.UTC(year, 11, 25);
  if (today > christmas) christmas = Date.UTC(year + 1, 11, 25);
  return Math.round((christmas - today) / 86_400_000);
}

/**
 * La saison de Noël : du 1er novembre au 25 décembre inclus, à l'heure de
 * Paris. L'appli prend alors sa direction « Noël » ; le reste de l'année,
 * sa direction « Toute l'année ».
 */
export function isChristmasSeason(now: Date = new Date()): boolean {
  const [, month, day] = parisDate(now);
  return month === 11 || (month === 12 && day <= 25);
}

/**
 * Le Noël auquel se rattache un achat : celui de son année, ou celui de
 * l'année suivante à partir du 26 décembre. Les achats d'un Noël passé
 * rejoignent les archives (« Noël 2026 »).
 */
export function christmasOf(date: Date): number {
  const [year, month, day] = parisDate(date);
  return month === 12 && day >= 26 ? year + 1 : year;
}
