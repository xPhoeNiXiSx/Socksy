"use client";

import { useEffect, useState } from "react";

import { Modal } from "../../ui/modal";
import { Submit } from "../../ui/submit";
import { addRecipientAction } from "./actions";
import { PurchaseForm } from "./purchase-form";

/** Le « + » d'un groupe prévient la modale par cet évènement. */
const ADD_FOR_EVENT = "socksy:ajouter-achat";

/** Petit « + » à droite d'un prénom : ajoute un cadeau pour cette personne. */
export function AddForButton({ recipient }: { recipient: string }) {
  return (
    <button
      type="button"
      className="add-for"
      aria-label={`Ajouter un cadeau pour ${recipient}`}
      onClick={() => window.dispatchEvent(new CustomEvent(ADD_FOR_EVENT, { detail: recipient }))}
    >
      +
    </button>
  );
}

/** Boutons « Ajouter un achat » et « Ajouter une personne », et leurs modales. */
export function AddDialogs({ recipients }: { recipients: string[] }) {
  // null : modale fermée ; "" : achat sans personne choisie d'avance.
  const [purchaseFor, setPurchaseFor] = useState<string | null>(null);
  const [personOpen, setPersonOpen] = useState(false);

  useEffect(() => {
    const open = (event: Event) => setPurchaseFor((event as CustomEvent<string>).detail);
    window.addEventListener(ADD_FOR_EVENT, open);
    return () => window.removeEventListener(ADD_FOR_EVENT, open);
  }, []);

  return (
    <>
      <div className="add-row">
        <button type="button" className="btn" onClick={() => setPurchaseFor("")}>
          Ajouter un achat
        </button>
        <button type="button" className="btn plain" onClick={() => setPersonOpen(true)}>
          Ajouter une personne
        </button>
      </div>

      <Modal
        open={purchaseFor !== null}
        onClose={() => setPurchaseFor(null)}
        title={purchaseFor ? `Un cadeau pour ${purchaseFor}` : "Ajouter un achat"}
      >
        <PurchaseForm
          recipients={recipients}
          recipient={purchaseFor || undefined}
          onDone={() => setPurchaseFor(null)}
        />
      </Modal>

      <Modal open={personOpen} onClose={() => setPersonOpen(false)} title="Ajouter une personne">
        <form
          className="form"
          action={async (formData) => {
            await addRecipientAction(formData);
            setPersonOpen(false);
          }}
        >
          <label>
            Prénom
            <input name="name" required maxLength={40} placeholder="Léon" autoComplete="off" autoFocus />
          </label>
          <Submit className="btn block" pending="Ajout…">
            Ajouter
          </Submit>
        </form>
      </Modal>
    </>
  );
}
