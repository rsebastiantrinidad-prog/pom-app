import { generateKeyPairSync, createSign } from "node:crypto";
import { beforeEach, describe, expect, it } from "vitest";
import { resetAccessKeyCache, verifyAccessJwt } from "./access";

const { publicKey, privateKey } = generateKeyPairSync("rsa", { modulusLength: 2048 });
const jwk = { ...(publicKey.export({ format: "jwk" }) as JsonWebKey), kid: "k1", alg: "RS256" };
const config = { teamDomain: "equipo.cloudflareaccess.com", aud: "aud-123" };
const now = 1_800_000_000_000;

const b64 = (o: unknown) => Buffer.from(JSON.stringify(o)).toString("base64url");
function token(payload: Record<string, unknown>, kid = "k1", key = privateKey) {
  const unsigned = `${b64({ alg: "RS256", kid })}.${b64(payload)}`;
  const sig = createSign("RSA-SHA256").update(unsigned).sign(key).toString("base64url");
  return `${unsigned}.${sig}`;
}
const good = {
  aud: ["aud-123"],
  iss: "https://equipo.cloudflareaccess.com",
  exp: now / 1000 + 3600,
  email: "Persona@Gmail.com",
};
const fetchImpl = (async () => new Response(JSON.stringify({ keys: [jwk] }))) as unknown as typeof fetch;

describe("token de Cloudflare Access (PER-163)", () => {
  beforeEach(resetAccessKeyCache);

  it("acepta un token válido y devuelve el mail en minúsculas", async () => {
    expect(await verifyAccessJwt(token(good), config, { fetchImpl, now })).toBe("persona@gmail.com");
  });

  it("rechaza audiencia, emisor o vencimiento incorrectos", async () => {
    expect(await verifyAccessJwt(token({ ...good, aud: ["otra"] }), config, { fetchImpl, now })).toBeNull();
    expect(await verifyAccessJwt(token({ ...good, iss: "https://otro.com" }), config, { fetchImpl, now })).toBeNull();
    expect(await verifyAccessJwt(token({ ...good, exp: now / 1000 - 1 }), config, { fetchImpl, now })).toBeNull();
  });

  it("rechaza firmas falsas, claves desconocidas y basura", async () => {
    const other = generateKeyPairSync("rsa", { modulusLength: 2048 }).privateKey;
    expect(await verifyAccessJwt(token(good, "k1", other), config, { fetchImpl, now })).toBeNull();
    expect(await verifyAccessJwt(token(good, "k9"), config, { fetchImpl, now })).toBeNull();
    expect(await verifyAccessJwt("no.es.jwt", config, { fetchImpl, now })).toBeNull();
    // Cambiar el mail invalida la firma.
    const [h, , s] = token(good).split(".");
    expect(await verifyAccessJwt(`${h}.${b64({ ...good, email: "intruso@gmail.com" })}.${s}`, config, { fetchImpl, now })).toBeNull();
  });
});
