/**
 * Verificación del token de Cloudflare Access (PER-163). Access pone en cada
 * pedido la cabecera `Cf-Access-Jwt-Assertion`, un JWT firmado (RS256) con las
 * claves públicas del equipo. Se verifica firma, emisor, audiencia y vencimiento
 * antes de confiar en el mail. Sin dependencias: WebCrypto.
 */

export interface AccessConfig {
  /** Ej. "mi-equipo.cloudflareaccess.com". */
  teamDomain: string;
  /** "Application Audience (AUD) Tag" de la aplicación en Access. */
  aud: string;
}

type Jwk = JsonWebKey & { kid?: string };

const b64urlToBytes = (s: string) => {
  const b64 = s.replace(/-/g, "+").replace(/_/g, "/") + "=".repeat((4 - (s.length % 4)) % 4);
  return Uint8Array.from(atob(b64), (c) => c.charCodeAt(0));
};
const decodeJson = (s: string) => JSON.parse(new TextDecoder().decode(b64urlToBytes(s)));

let cache: { domain: string; keys: Jwk[]; at: number } | null = null;
const CERTS_TTL_MS = 60 * 60_000;

/** Claves públicas del equipo (se guardan una hora en memoria). */
async function getKeys(teamDomain: string, fetchImpl: typeof fetch): Promise<Jwk[]> {
  if (cache && cache.domain === teamDomain && Date.now() - cache.at < CERTS_TTL_MS) return cache.keys;
  const res = await fetchImpl(`https://${teamDomain}/cdn-cgi/access/certs`);
  if (!res.ok) throw new Error(`certs ${res.status}`);
  const { keys } = (await res.json()) as { keys: Jwk[] };
  cache = { domain: teamDomain, keys, at: Date.now() };
  return keys;
}

/** Devuelve el mail verificado del token, o null si el token no es válido. */
export async function verifyAccessJwt(
  token: string,
  config: AccessConfig,
  opts: { fetchImpl?: typeof fetch; now?: number } = {},
): Promise<string | null> {
  try {
    const [h, p, s] = token.split(".");
    if (!h || !p || !s) return null;
    const header = decodeJson(h) as { alg?: string; kid?: string };
    const payload = decodeJson(p) as { aud?: string | string[]; iss?: string; exp?: number; nbf?: number; email?: string };
    if (header.alg !== "RS256") return null;

    const keys = await getKeys(config.teamDomain, opts.fetchImpl ?? fetch);
    const jwk = keys.find((k) => k.kid === header.kid);
    if (!jwk) return null;
    const key = await crypto.subtle.importKey("jwk", jwk, { name: "RSASSA-PKCS1-v1_5", hash: "SHA-256" }, false, ["verify"]);
    const ok = await crypto.subtle.verify(
      "RSASSA-PKCS1-v1_5",
      key,
      b64urlToBytes(s),
      new TextEncoder().encode(`${h}.${p}`),
    );
    if (!ok) return null;

    const now = Math.floor((opts.now ?? Date.now()) / 1000);
    const auds = Array.isArray(payload.aud) ? payload.aud : [payload.aud];
    if (!auds.includes(config.aud)) return null;
    if (payload.iss !== `https://${config.teamDomain}`) return null;
    if (!payload.exp || payload.exp < now) return null;
    if (payload.nbf && payload.nbf > now + 60) return null;
    const email = typeof payload.email === "string" ? payload.email.trim().toLowerCase() : "";
    return email.includes("@") ? email : null;
  } catch {
    return null;
  }
}

/** Para tests: olvida las claves guardadas. */
export function resetAccessKeyCache() {
  cache = null;
}
