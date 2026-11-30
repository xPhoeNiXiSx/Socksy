"use client";

import { useEffect, useState } from "react";

/**
 * Les deux façons de donner une image à un cadeau, mises en avant dans les
 * formulaires : le lien du produit (sa photo est récupérée) et une photo
 * envoyée depuis le téléphone (hébergée par Socksy).
 */

export function LinkInput({ defaultValue }: { defaultValue?: string | null }) {
  return (
    <label className="big-field">
      Lien du produit
      <input
        name="link"
        inputMode="url"
        placeholder="https://…"
        defaultValue={defaultValue ?? ""}
      />
      <span className="hint">Facultatif. Sa photo est récupérée automatiquement.</span>
    </label>
  );
}

export function PhotoPicker({ current }: { current?: string | null }) {
  const [preview, setPreview] = useState<string | null>(null);

  // L'aperçu local est libéré quand il change ou que le formulaire disparaît.
  useEffect(() => () => {
    if (preview) URL.revokeObjectURL(preview);
  }, [preview]);

  const shown = preview ?? current ?? null;

  return (
    <label className="photo-pick">
      <input
        type="file"
        name="photo"
        accept="image/*"
        className="visually-hidden"
        onChange={(event) => {
          const file = event.target.files?.[0];
          setPreview(file ? URL.createObjectURL(file) : null);
        }}
      />
      {shown ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={shown} alt="" referrerPolicy="no-referrer" />
      ) : (
        <svg
          width="40"
          height="40"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
          aria-hidden="true"
        >
          <path d="M4 8h3l2-3h6l2 3h3v11H4z" />
          <circle cx="12" cy="13" r="3.5" />
        </svg>
      )}
      <span className="photo-pick-label">
        {preview ? "Changer la photo" : current ? "Remplacer par ma photo" : "Ajouter une photo"}
      </span>
      <span className="hint">Facultatif. Prends-la ou choisis-la dans ta galerie.</span>
    </label>
  );
}

/**
 * L'adresse d'une image trouvée sur le web, en recours : repliée, parce
 * que le lien et la photo couvrent l'essentiel.
 */
export function ImageAddressInput({ defaultValue }: { defaultValue?: string | null }) {
  return (
    <details className="more">
      <summary>Ou l&apos;adresse d&apos;une image du web</summary>
      <label>
        Adresse de l&apos;image
        <input
          name="imageUrl"
          inputMode="url"
          placeholder="https://…/photo.jpg"
          defaultValue={defaultValue ?? ""}
        />
        <span className="hint">
          Appui long sur une image, « Copier l&apos;adresse de l&apos;image », puis colle-la ici.
          Vide ce champ pour reprendre la photo du lien.
        </span>
      </label>
    </details>
  );
}

/** Le choix de la priorité, en trois pastilles. */
export function PriorityInput({ defaultValue = 2 }: { defaultValue?: number }) {
  const options = [
    { value: 3, label: "Très envie", stars: 3 },
    { value: 2, label: "Envie", stars: 2 },
    { value: 1, label: "Si tu veux", stars: 1 },
  ];
  return (
    <fieldset className="priority-pick">
      <legend>Priorité</legend>
      <div className="priority-options">
        {options.map((option) => (
          <label key={option.value} className="priority-option">
            <input
              type="radio"
              name="priority"
              value={option.value}
              defaultChecked={option.value === defaultValue}
              className="visually-hidden"
            />
            <span className="priority-stars" aria-hidden="true">
              {"★".repeat(option.stars)}
            </span>
            {option.label}
          </label>
        ))}
      </div>
    </fieldset>
  );
}
