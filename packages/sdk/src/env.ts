/**
 * Signed License PEM resolution from **`process.env`**
 * (`SIGNED_LICENSE_PRIVATE_KEY`, `SIGNED_LICENSE_PUBLIC_KEY_PEM`).
 * Uses {@link sanitizePemValue} from `./admin.js`. Prefer **`@signed-license/sdk/admin`** for crypto helpers only.
 */
import { sanitizePemValue } from "./admin.js";

const ERR_SIGNED_LICENSE_PRIVATE_KEY = "SIGNED_LICENSE_PRIVATE_KEY is not set or empty.";
const ERR_SIGNED_LICENSE_PUBLIC_KEY = "SIGNED_LICENSE_PUBLIC_KEY_PEM is not set or empty.";

/** PKCS#8 PEM for Ed25519 signing from **`SIGNED_LICENSE_PRIVATE_KEY`**. */
export function resolveSignedLicensePrivateKeyPemFromEnv(): string {
  const raw = process.env.SIGNED_LICENSE_PRIVATE_KEY;
  if (raw === undefined) throw new Error(ERR_SIGNED_LICENSE_PRIVATE_KEY);
  const pem = sanitizePemValue(raw);
  if (pem === "") throw new Error(ERR_SIGNED_LICENSE_PRIVATE_KEY);
  return pem;
}

/** SPKI PEM for Ed25519 verification from **`SIGNED_LICENSE_PUBLIC_KEY_PEM`**. */
export function resolveSignedLicensePublicKeyPemFromEnv(): string {
  const raw = process.env.SIGNED_LICENSE_PUBLIC_KEY_PEM;
  if (raw === undefined) throw new Error(ERR_SIGNED_LICENSE_PUBLIC_KEY);
  const pem = sanitizePemValue(raw);
  if (pem === "") throw new Error(ERR_SIGNED_LICENSE_PUBLIC_KEY);
  return pem;
}
