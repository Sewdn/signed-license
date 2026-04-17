#!/usr/bin/env bun
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { BunRuntime } from "@effect/platform-bun";
import { Command } from "effect/unstable/cli";
import { Effect, pipe } from "effect";
import type { Effect as EffectType } from "effect/Effect";
import { rootCommand } from "./commands/subcommands.js";
import { SignedLicenseAppLayer } from "./services/layers.js";

const __dirname = dirname(fileURLToPath(import.meta.url));
const pkg = JSON.parse(readFileSync(join(__dirname, "..", "package.json"), "utf-8")) as {
  version?: string;
};

const program = Command.run(rootCommand, {
  version: pkg.version ?? "0.0.0",
});

const runnable = pipe(program, Effect.provide(SignedLicenseAppLayer)) as EffectType<
  void,
  unknown,
  never
>;

BunRuntime.runMain(runnable);
