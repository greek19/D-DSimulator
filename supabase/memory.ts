// Server-only. Domain-separated encryption key, fresh IV, campaign-bound AAD.
// Returning ciphertext lets a rejected proposal leave the old state untouched.
const enc = new TextEncoder();
export type PrivateNotes = { plot: string; recap: string };
async function derive(secret: string) {
  if (!secret || secret.length < 24) throw Error("Missing key");
  const base = await crypto.subtle.importKey(
    "raw",
    enc.encode(secret),
    "HKDF",
    false,
    ["deriveKey"],
  );
  return crypto.subtle.deriveKey(
    {
      name: "HKDF",
      hash: "SHA-256",
      salt: enc.encode("dd-memory-v1"),
      info: enc.encode("campaign-notes"),
    },
    base,
    { name: "AES-GCM", length: 256 },
    false,
    ["encrypt", "decrypt"],
  );
}
export async function seal(notes: PrivateNotes, title: string, secret: string) {
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const bytes = enc.encode(JSON.stringify(notes));
  if (bytes.length > 32000) throw Error("Notes too large");
  const data = await crypto.subtle.encrypt(
    { name: "AES-GCM", iv, additionalData: enc.encode(title) },
    await derive(secret),
    bytes,
  );
  return "v1." + btoa(String.fromCharCode(...iv, ...new Uint8Array(data)));
}
export async function unseal(
  token: string,
  title: string,
  secret: string,
): Promise<PrivateNotes> {
  if (!token.startsWith("v1.") || token.length > 44000)
    throw Error("Invalid memory");
  const data = Uint8Array.from(atob(token.slice(3)), (c) => c.charCodeAt(0));
  const decoded = await crypto.subtle.decrypt(
    {
      name: "AES-GCM",
      iv: data.slice(0, 12),
      additionalData: enc.encode(title),
    },
    await derive(secret),
    data.slice(12),
  );
  return JSON.parse(new TextDecoder().decode(decoded));
}
