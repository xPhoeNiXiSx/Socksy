"use client";

import Link from "next/link";
import { useActionState } from "react";

import { formatEurosInput } from "@/lib/money";
import type { Purchase } from "@/lib/purchases";

import { Chevron } from "../../ui/chevron";
import { ImageAddressInput, LinkInput, PhotoPicker } from "../gift-inputs";
import { withShrunkPhoto } from "../wish-form";
import {
  addPurchaseAction,
  updatePurchaseAction,
  type PurchaseFormState,
} from "./actions";

const submitNew = withShrunkPhoto(addPurchaseAction);
const submitEdit = withShrunkPhoto(updatePurchaseAction);

/** Les champs d'un achat, communs à l'ajout et à la modification. */
function PurchaseFields({
  purchase,
  recipients,
  recipient,
}: {
  purchase?: Purchase;
  recipients: string[];
  /** Personne déjà choisie, depuis le « + » d'un groupe. */
  recipient?: string;
}) {
  return (
    <>
      <label>
        Pour qui
        <input
          name="recipient"
          required
          maxLength={40}
          list="recipients"
          placeholder="Maman"
          autoComplete="off"
          defaultValue={purchase?.recipient ?? recipient}
        />
        {/* Les prénoms déjà saisis, pour ne pas créer « maman » à côté de « Maman ». */}
        <datalist id="recipients">
          {recipients.map((name) => (
            <option key={name} value={name} />
          ))}
        </datalist>
      </label>
      <label>
        Cadeau
        <input
          name="title"
          required
          maxLength={200}
          placeholder="Un pull en laine"
          defaultValue={purchase?.title}
        />
      </label>
      <label className="check">
        <input type="checkbox" name="idea" defaultChecked={purchase?.idea} />
        Juste une idée, pas encore acheté
      </label>
      <LinkInput defaultValue={purchase?.link} />
      <PhotoPicker current={purchase?.imageUrl} />
      <label>
        Prix payé (facultatif)
        <input
          name="price"
          inputMode="decimal"
          placeholder="49,90"
          defaultValue={formatEurosInput(purchase?.priceCents ?? null)}
        />
      </label>
      <label className="check">
        <input type="checkbox" name="giftCard" defaultChecked={purchase?.giftCard} />
        Payé avec une carte cadeau
      </label>
      <label>
        Note (facultatif)
        <textarea
          name="note"
          rows={2}
          maxLength={500}
          placeholder="Caché dans l'armoire, ticket cadeau…"
          defaultValue={purchase?.note ?? ""}
        />
      </label>
      <ImageAddressInput defaultValue={purchase?.imageUrl} />
    </>
  );
}

export function PurchaseForm({
  recipients,
  recipient,
}: {
  recipients: string[];
  recipient?: string;
}) {
  const [state, action, pending] = useActionState<PurchaseFormState, FormData>(submitNew, {});

  return (
    <details
      id="ajouter-achat"
      className="panel"
      open={state.ok === undefined && !recipient ? undefined : true}
    >
      <summary>
        <span>Ajouter un achat</span>
        <Chevron />
      </summary>
      {/* La clé change après chaque ajout réussi : les champs repartent à vide. */}
      <form key={`${state.ok ?? 0}-${recipient ?? ""}`} action={action} className="form">
        <PurchaseFields recipients={recipients} recipient={recipient} />
        {state.error ? <p className="error">{state.error}</p> : null}
        <button type="submit" className="btn block" disabled={pending}>
          {pending ? "Ajout…" : "Ajouter"}
        </button>
      </form>
    </details>
  );
}

export function EditPurchaseForm({
  purchase,
  recipients,
}: {
  purchase: Purchase;
  recipients: string[];
}) {
  const [state, action, pending] = useActionState<PurchaseFormState, FormData>(submitEdit, {});

  return (
    <form action={action} className="panel form">
      <input type="hidden" name="id" value={purchase.id} />
      <PurchaseFields purchase={purchase} recipients={recipients} />
      {state.error ? <p className="error">{state.error}</p> : null}
      <button type="submit" className="btn block" disabled={pending}>
        {pending ? "Enregistrement…" : "Enregistrer"}
      </button>
      <Link href="/ma-liste/achats" className="btn plain block">
        Annuler
      </Link>
    </form>
  );
}
