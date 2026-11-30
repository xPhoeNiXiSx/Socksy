"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";

import { closeSession, isOwner } from "@/lib/auth";
import { forgetImage, readGiftFields, text } from "@/lib/gift-form";
import { createWish, deleteWish, parsePriority, updateWish } from "@/lib/wishes";

export type WishFormState = { error?: string; ok?: number };

/**
 * Le proxy ferme déjà /ma-liste, mais une action serveur reste un point
 * d'entrée à part entière : elle vérifie la session elle-même.
 */
async function requireOwner(): Promise<void> {
  if (!(await isOwner())) redirect("/login?next=/ma-liste");
}

export async function addWishAction(
  state: WishFormState,
  formData: FormData,
): Promise<WishFormState> {
  await requireOwner();

  const wish = await readGiftFields(formData);
  if ("error" in wish) return { ...state, error: wish.error };

  await createWish({ ...wish, priority: parsePriority(text(formData, "priority")) });
  revalidatePath("/", "layout");
  // Le compteur change à chaque ajout : le formulaire s'en sert pour se vider.
  return { ok: (state.ok ?? 0) + 1 };
}

export async function updateWishAction(
  state: WishFormState,
  formData: FormData,
): Promise<WishFormState> {
  await requireOwner();

  const wish = await readGiftFields(formData);
  if ("error" in wish) return { ...state, error: wish.error };

  const result = await updateWish(text(formData, "id"), {
    ...wish,
    priority: parsePriority(text(formData, "priority")),
  });
  if (result) await forgetImage(result.previousImageUrl, wish.imageUrl);

  revalidatePath("/", "layout");
  redirect("/ma-liste");
}

export async function deleteWishAction(formData: FormData): Promise<void> {
  await requireOwner();
  const id = text(formData, "id");
  if (id) await forgetImage(await deleteWish(id), null);
  revalidatePath("/", "layout");
}

export async function logoutAction(): Promise<void> {
  await closeSession();
  redirect("/");
}
