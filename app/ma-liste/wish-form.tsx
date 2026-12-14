"use client";

import Link from "next/link";
import { useActionState, useEffect, useState } from "react";

import { formatEurosInput } from "@/lib/money";
import type { Wish } from "@/lib/wishes";

import { Modal } from "../ui/modal";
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
          autoFocus={!wish}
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

/** Bouton « Ajouter une envie » : le formulaire s'ouvre dans une modale. */
export function WishForm() {
  const [open, setOpen] = useState(false);

  return (
    <>
      <button type="button" className="btn block add-main" onClick={() => setOpen(true)}>
        Ajouter une envie
      </button>
      <Modal open={open} onClose={() => setOpen(false)} title="Ajouter une envie">
        <NewWishForm onDone={() => setOpen(false)} />
      </Modal>
    </>
  );
}

function NewWishForm({ onDone }: { onDone: () => void }) {
  const [state, action, pending] = useActionState<WishFormState, FormData>(submitNew, {});

  useEffect(() => {
    if (state.ok !== undefined) onDone();
  }, [state.ok, onDone]);

  return (
    <form action={action} className="form">
      <WishFields />
      {state.error ? <p className="error">{state.error}</p> : null}
      <button type="submit" className="btn block" disabled={pending}>
        {pending ? "Ajout…" : "Ajouter à ma liste"}
      </button>
    </form>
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
