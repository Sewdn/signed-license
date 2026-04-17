import { Context, Layer } from "effect";
import {
  createSignedLicenseService,
  type SignedLicenseService,
  type SignedLicenseServiceConfig,
} from "@signed-license/sdk";

/**
 * Effect {@link Context.Service} for the SDK’s {@link createSignedLicenseService} API
 * (verify, mint, narrow, keygen). Use {@link SignedLicenseLive} or {@link makeSignedLicenseLive}.
 */
export const SignedLicense = Context.Service<SignedLicenseService>(
  "@signed-license/cli/SignedLicense",
);

/** Default layer: env-based keys (`SIGNED_LICENSE_PUBLIC_KEY_PEM`, `SIGNED_LICENSE_PRIVATE_KEY`). */
export const SignedLicenseLive = Layer.succeed(SignedLicense)(createSignedLicenseService());

/** Build a layer with optional PEM overrides (e.g. tests). */
export const makeSignedLicenseLive = (config: SignedLicenseServiceConfig = {}) =>
  Layer.succeed(SignedLicense)(createSignedLicenseService(config));

export type { SignedLicenseService, SignedLicenseServiceConfig };
