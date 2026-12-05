import { z } from "zod";

export const waveReferenceSchema = z.string().transform((value) => value.trim().replace(/\s/g, "").toUpperCase())
  .pipe(z.string().regex(/^[A-Z0-9-]{6,80}$/, "Référence Wave invalide (6 à 80 caractères)."));

export function deviceLabel(userAgent: string) {
  const platform = /iPhone|iPad/i.test(userAgent) ? "iPhone / iPad" : /Android/i.test(userAgent) ? "Android" : /Windows/i.test(userAgent) ? "Windows" : /Macintosh/i.test(userAgent) ? "Mac" : "Ordinateur";
  const browser = /Edg\//.test(userAgent) ? "Edge" : /Chrome|CriOS/.test(userAgent) ? "Chrome" : /Firefox|FxiOS/.test(userAgent) ? "Firefox" : /Safari/.test(userAgent) ? "Safari" : "Navigateur";
  return `${browser} · ${platform}`;
}