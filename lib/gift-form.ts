import { del, put } from "@vercel/blob";

import { fetchLinkImage, isStoredImage, isUploadConfigured } from "@/lib/images";
import { parseEuros } from "@/lib/money";
import { normalizeLink } from "@/lib/wishes";

/**
 * Lecture des formulaires de cadeau, communs à la liste d'envies et à la
 * page des achats : titre, prix, lien, photo et note.
 */

/** Le navigateur réduit la photo avant l'envoi : au-delà, ce n'est pas normal. */
const MAX_PHOTO_BYTES = 3 * 1024 * 1024;

export type GiftFields = {
  title: string;
  link: string | null;
  priceCents: number | null;
  note: string | null;
  imageUrl: string | null;
};

export function text(formData: FormData, name: string): string {
  const value = formData.get(name);
  return typeof value === "string" ? value.trim() : "";
}

/** La photo envoyée, si l'on en a choisi une. */
function photoOf(formData: FormData): File | null {
  const value = formData.get("photo");
  return value instanceof File && value.size > 0 ? value : null;
}

/**
 * Lit et vérifie les champs d'un cadeau. La photo se choisit dans cet ordre :
 * celle qu'on envoie, puis l'adresse d'image collée, puis celle de la page
 * du lien. `folder` range les photos envoyées dans Vercel Blob.
 */
export async function readGiftFields(
  formData: FormData,
  folder: string,
): Promise<GiftFields | { error: string }> {
  const title = text(formData, "title");
  if (!title) return { error: "Donne un nom au cadeau." };

  const link = normalizeLink(text(formData, "link"));
  if (link === undefined) return { error: "Ce lien n'est pas valide." };

  const priceCents = parseEuros(text(formData, "price"));
  if (priceCents === undefined) {
    return { error: "Le prix doit être un montant, par exemple 24,90." };
  }

  const pastedImage = text(formData, "imageUrl");
  const imageAddress = pastedImage ? normalizeLink(pastedImage) : null;
  if (imageAddress === undefined) return { error: "L'adresse de l'image n'est pas valide." };

  const photo = photoOf(formData);
  let imageUrl: string | null;
  if (photo) {
    if (!isUploadConfigured()) {
      return { error: "L'envoi de photos n'est pas encore activé (Vercel Blob)." };
    }
    if (!photo.type.startsWith("image/")) return { error: "Ce fichier n'est pas une image." };
    if (photo.size > MAX_PHOTO_BYTES) return { error: "Cette photo est trop lourde." };

    const blob = await put(`${folder}/${crypto.randomUUID()}.jpg`, photo, {
      access: "public",
      contentType: photo.type,
    });
    imageUrl = blob.url;
  } else if (imageAddress) {
    imageUrl = imageAddress;
  } else {
    imageUrl = link ? await fetchLinkImage(link) : null;
  }

  return { title, link, priceCents, note: text(formData, "note") || null, imageUrl };
}

/** Range une photo envoyée qui ne sert plus. Un échec ne bloque rien. */
export async function forgetImage(previous: string | null, current: string | null): Promise<void> {
  if (previous && previous !== current && isStoredImage(previous) && isUploadConfigured()) {
    await del(previous).catch(() => {});
  }
}
