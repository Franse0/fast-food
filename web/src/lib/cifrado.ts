// Cifrado de los tokens de Mercado Pago de cada local: AES-256-GCM con la clave de CLAVE_CIFRADO
// (32 bytes en base64). Se guarda "v1$<iv>$<etiqueta>$<cifrado>" en base64url. De quién es va como
// dato asociado ("local:<id>"): lo cifrado para un local no se descifra en otro. Mismo criterio que cobrada.
import { createCipheriv, createDecipheriv, randomBytes } from "node:crypto";

function clave() {
  const k = Buffer.from(process.env.CLAVE_CIFRADO ?? "", "base64");
  if (k.length !== 32) throw new Error("CLAVE_CIFRADO tiene que ser una clave de 32 bytes en base64.");
  return k;
}

export function cifrar(texto: string, asociado: string) {
  const iv = randomBytes(12);
  const c = createCipheriv("aes-256-gcm", clave(), iv, { authTagLength: 16 });
  c.setAAD(Buffer.from(asociado));
  const cifrado = Buffer.concat([c.update(texto, "utf8"), c.final()]);
  return ["v1", ...[iv, c.getAuthTag(), cifrado].map((b) => b.toString("base64url"))].join("$");
}

// Tira error si la clave cambió, si el texto se tocó o si es de otro.
export function descifrar(guardado: string, asociado: string) {
  const [v, iv, tag, cifrado] = guardado.split("$");
  if (v !== "v1" || !iv || !tag || !cifrado) throw new Error("Formato de cifrado desconocido");
  const d = createDecipheriv("aes-256-gcm", clave(), Buffer.from(iv, "base64url"), { authTagLength: 16 });
  d.setAAD(Buffer.from(asociado));
  d.setAuthTag(Buffer.from(tag, "base64url"));
  return Buffer.concat([d.update(Buffer.from(cifrado, "base64url")), d.final()]).toString("utf8");
}
