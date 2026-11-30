import { readStoredImage, storedImageId } from "@/lib/images";

/**
 * Sert une photo stockée dans la base. Publique, comme la liste : les
 * invités doivent voir les photos. Une photo ne change jamais (une nouvelle
 * photo reçoit un nouvel identifiant), d'où le cache sans limite.
 */
export async function GET(
  _request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const { id } = await params;
  const stored = storedImageId(`/images/${id}`) ? await readStoredImage(id) : null;
  if (!stored) return new Response("Photo introuvable", { status: 404 });

  return new Response(new Uint8Array(stored.bytes), {
    headers: {
      "content-type": stored.contentType,
      "cache-control": "public, max-age=31536000, immutable",
      "x-content-type-options": "nosniff",
    },
  });
}
