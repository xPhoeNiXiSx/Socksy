"use client";

import Link from "next/link";
import { useActionState } from "react";

import { formatEurosInput } from "@/lib/money";
import type { Purchase } from "@/lib/purchases";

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
  uploads,
}: {
  purchase?: Purchase;
  recipients: string[];
  uploads: boolean;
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
          defaultValue={purchase?.recipient}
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
      <label>
        Prix payé (facultatif)
        <input
          name="price"
          inputMode="decimal"
          placeholder="49,90"
          defaultValue={formatEurosInput(purchase?.priceCents ?? null)}
        />
      </label>
      <label>
        Lien (facultatif)
        <input name="link" inputMode="url" placeholder="https://…" defaultValue={purchase?.link ?? ""} />
        <span className="hint">La photo du produit est récupérée depuis le lien.</span>
      </label>
      <label>
        Adresse d&apos;une image (facultatif)
        <input
          name="imageUrl"
          inputMode="url"
          placeholder="https://…/photo.jpg"
          defaultValue={purchase?.imageUrl ?? ""}
        />
        <span className="hint">Remplace celle du lien.</span>
      </label>
      {uploads ? (
        <label>
          Ta photo (facultatif)
          <input type="file" name="photo" accept="image/*" />
          <span className="hint">Remplace toutes les autres.</span>
        </label>
      ) : null}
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
    </>
  );
}

export function PurchaseForm({ recipients, uploads }: { recipients: string[]; uploads: boolean }) {
  const [state, action, pending] = useActionState<PurchaseFormState, FormData>(submitNew, {});

  return (
    <details className="panel" open={state.ok === undefined ? undefined : true}>
      <summary>+ Ajouter un achat</summary>
      {/* La clé change après chaque ajout réussi : les champs repartent à vide. */}
      <form key={state.ok ?? 0} action={action} className="form">
        <PurchaseFields recipients={recipients} uploads={uploads} />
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
  uploads,
}: {
  purchase: Purchase;
  recipients: string[];
  uploads: boolean;
}) {
  const [state, action, pending] = useActionState<PurchaseFormState, FormData>(submitEdit, {});

  return (
    <form action={action} className="panel form">
      <input type="hidden" name="id" value={purchase.id} />
      <PurchaseFields purchase={purchase} recipients={recipients} uploads={uploads} />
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
