import { Command } from "effect/unstable/cli";
import { keygenCommand } from "./keygen.js";
import { mintCommand } from "./mint.js";
import { decodeCommand, verifyCommand } from "./verify.js";

export const rootCommand = Command.make("signed-license").pipe(
  Command.withDescription("Signed-license tokens — generate keys, mint, decode, and verify."),
  Command.withSubcommands([decodeCommand, keygenCommand, mintCommand, verifyCommand]),
);
