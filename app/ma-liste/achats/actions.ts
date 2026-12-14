"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";

import { isOwner } from "@/lib/auth";
import { forgetImage, readGiftFields, text } from "@/lib/gift-form";
import {
  createPurchase,
  addRecipient,
  deletePurchase,
  removeRecipient,
  markBought,
  updatePurchase,
  type PurchaseInput,
} from "@/lib/purchases";

export type PurchaseFormState = { error?: string; ok?: number };

/** Page privée : chaque action vérifie la session elle-même, en plus du proxy. */
async function requireOwner(): Promise<void> {
  if (!(await isOwner())) redirect("/login?next=/ma-liste/achats");
}

async function readPurchase(formData: FormData): Promise<PurchaseInput | { error: string }> {
  const recipient = text(formData, "recipient").slice(0, 40);
  if (!recipient) return { error: "Pour qui est ce cadeau ?" };

  const fields = await readGiftFields(formData);
  if ("error" in fields) return fields;
  return {
    ...fields,
    recipient,
    giftCard: formData.get("giftCard") === "on",
    idea: formData.get("idea") === "on",
  };
}

export async function addPurchaseAction(
  state: PurchaseFormState,
  formData: FormData,
): Promise<PurchaseFormState> {
  await requireOwner();

  const purchase = await readPurchase(formData);
  if ("error" in purchase) return { ...state, error: purchase.error };

  await createPurchase(purchase);
  revalidatePath("/ma-liste/achats", "layout");
  return { ok: (state.ok ?? 0) + 1 };
}

export async function updatePurchaseAction(
  state: PurchaseFormState,
  formData: FormData,
): Promise<PurchaseFormState> {
  await requireOwner();

  const purchase = await readPurchase(formData);
  if ("error" in purchase) return { ...state, error: purchase.error };

  const result = await updatePurchase(text(formData, "id"), purchase);
  if (result) await forgetImage(result.previousImageUrl, purchase.imageUrl);

  revalidatePath("/ma-liste/achats", "layout");
  redirect("/ma-liste/achats");
}

export async function deletePurchaseAction(formData: FormData): Promise<void> {
  await requireOwner();
  const id = text(formData, "id");
  if (id) await forgetImage(await deletePurchase(id), null);
  revalidatePath("/ma-liste/achats", "layout");
}

/** « Je l'ai acheté » : l'idée devient un achat, on passe au prix payé. */
export async function markBoughtAction(formData: FormData): Promise<void> {
  await requireOwner();
  const id = text(formData, "id");
  const found = id ? await markBought(id) : false;
  revalidatePath("/ma-liste/achats", "layout");
  redirect(found ? `/ma-liste/achats/modifier/${id}` : "/ma-liste/achats");
}

export async function addRecipientAction(formData: FormData): Promise<void> {
  await requireOwner();
  await addRecipient(text(formData, "name").slice(0, 40));
  revalidatePath("/ma-liste/achats", "layout");
}

export async function removeRecipientAction(formData: FormData): Promise<void> {
  await requireOwner();
  const name = text(formData, "name");
  if (name) await removeRecipient(name);
  revalidatePath("/ma-liste/achats", "layout");
}
