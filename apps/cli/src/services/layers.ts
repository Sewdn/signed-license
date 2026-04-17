import { Layer } from "effect";
import { BunServices } from "@effect/platform-bun";
import { SignedLicenseLive } from "./signed-license-service.js";

export const SignedLicenseAppLayer = Layer.merge(BunServices.layer, SignedLicenseLive);
