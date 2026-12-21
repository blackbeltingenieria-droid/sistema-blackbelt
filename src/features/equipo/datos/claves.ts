// features/equipo/datos/claves.ts — claves de acceso de la demo. Se guarda solo la huella PBKDF2 con sal, nunca la clave.
const LETRAS = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
const hex = (b: Uint8Array) => [...b].map((x) => x.toString(16).padStart(2, '0')).join('');
const bytes = (s: string) => new Uint8Array((s.match(/../g) ?? []).map((x) => parseInt(x, 16)));

/** Clave temporal legible, sin caracteres que se confundan (0/O, 1/l). */
export function claveTemporal(): string {
  const letras: string[] = [];
  while (letras.length < 12) {
    // Se descartan los valores que harían más probables algunas letras.
    for (const n of crypto.getRandomValues(new Uint8Array(24))) if (n < 256 - (256 % LETRAS.length) && letras.length < 12) letras.push(LETRAS[n % LETRAS.length]);
  }
  return [0, 4, 8].map((i) => letras.slice(i, i + 4).join('')).join('-');
}
export async function huellaDe(clave: string, sal = hex(crypto.getRandomValues(new Uint8Array(16)))) {
  const base = await crypto.subtle.importKey('raw', new TextEncoder().encode(clave), 'PBKDF2', false, ['deriveBits']);
  const bits = await crypto.subtle.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', salt: bytes(sal), iterations: 210_000 }, base, 256);
  return { huella: hex(new Uint8Array(bits)), sal };
}
export function motivoClaveDebil(clave: string, persona: { nombre: string; correo: string }): string | null {
  if (clave.length < 10) return 'Use al menos 10 caracteres.';
  const plano = clave.toLowerCase();
  if ([...persona.nombre.toLowerCase().split(' '), persona.correo.split('@')[0]].some((x) => x.length > 3 && plano.includes(x))) return 'No incluya su nombre ni su correo.';
  if (new Set(plano).size < 5) return 'Combine más caracteres distintos.';
  return null;
}
