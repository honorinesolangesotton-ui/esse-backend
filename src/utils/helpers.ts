/**
 * Génère une référence unique pour les commandes.
 * Format : ESSE-<timestamp base36 majuscule>
 */
export function generateOrderRef(): string {
  return `ESSE-${Date.now().toString(36).toUpperCase()}`;
}

/**
 * Génère un slug URL-safe à partir d'un nom.
 */
export function slugify(text: string, suffix?: string): string {
  let slug = text
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "") // Supprime les accents
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");

  if (suffix) slug += `-${suffix}`;
  return slug;
}

/**
 * URL d'avatar fallback via UI Avatars.
 */
export function avatarFallback(name: string, color = "fd5a06"): string {
  const encoded = encodeURIComponent(name);
  return `https://ui-avatars.com/api/?name=${encoded}&background=${color}&color=fff&bold=true`;
}
