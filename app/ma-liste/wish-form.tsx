"use client";

import Link from "next/link";
import { useActionState } from "react";

import { formatEurosInput } from "@/lib/money";
import type { Wish } from "@/lib/wishes";

import { Chevron } from "../ui/chevron";
import { ImageAddressInput, LinkInput, PhotoPicker, PriorityInput } from "./gift-inputs";
import { addWishAction, updateWishAction, type WishFormState } from "./actions";
import { shrinkPhoto } from "./shrink";

/** Réduit la photo choisie, s'il y en a une, avant l'envoi au serveur. */
export function withShrunkPhoto(
  send: (state: WishFormState, formData: FormData) => Promise<WishFormState>,
) {
  return async (state: WishFormState, formData: FormData): Promise<WishFormState> => {
    const photo = formData.get("photo");
    if (photo instanceof File && photo.size > 0) {
      try {
        formData.set("photo", await shrinkPhoto(photo));
      } catch {
        return { ...state, error: "Impossible de lire cette photo." };
      }
    }
    return send(state, formData);
  };
}

const submitNew = withShrunkPhoto(addWishAction);
const submitEdit = withShrunkPhoto(updateWishAction);

/** Les champs d'une envie, communs à l'ajout et à la modification. */
function WishFields({ wish }: { wish?: Wish }) {
  return (
    <>
      <label>
        Envie
        <input
          name="title"
          required
          maxLength={200}
          placeholder="Un pull tout doux"
          defaultValue={wish?.title}
        />
      </label>
      <PriorityInput defaultValue={wish?.priority} />
      <LinkInput defaultValue={wish?.link} />
      <PhotoPicker current={wish?.imageUrl} />
      <label>
        Prix indicatif (facultatif)
        <input
          name="price"
          inputMode="decimal"
          placeholder="49,90"
          defaultValue={formatEurosInput(wish?.priceCents ?? null)}
        />
      </label>
      <label>
        Note (facultatif)
        <textarea
          name="note"
          rows={2}
          maxLength={500}
          placeholder="Taille, couleur…"
          defaultValue={wish?.note ?? ""}
        />
      </label>
      <ImageAddressInput defaultValue={wish?.imageUrl} />
    </>
  );
}

export function WishForm() {
  const [state, action, pending] = useActionState<WishFormState, FormData>(submitNew, {});

  return (
    <details className="panel" open={state.ok === undefined ? undefined : true}>
      <summary>
        <span>Ajouter une envie</span>
        <Chevron />
      </summary>
      {/* La clé change après chaque ajout réussi : les champs repartent à vide. */}
      <form key={state.ok ?? 0} action={action} className="form">
        <WishFields />
        {state.error ? <p className="error">{state.error}</p> : null}
        <button type="submit" className="btn block" disabled={pending}>
          {pending ? "Ajout…" : "Ajouter à ma liste"}
        </button>
      </form>
    </details>
  );
}

export function EditWishForm({ wish }: { wish: Wish }) {
  const [state, action, pending] = useActionState<WishFormState, FormData>(submitEdit, {});

  return (
    <form action={action} className="panel form">
      <input type="hidden" name="id" value={wish.id} />
      <WishFields wish={wish} />
      {state.error ? <p className="error">{state.error}</p> : null}
      <button type="submit" className="btn block" disabled={pending}>
        {pending ? "Enregistrement…" : "Enregistrer"}
      </button>
      <Link href="/ma-liste" className="btn plain block">
        Annuler
      </Link>
    </form>
  );
}
