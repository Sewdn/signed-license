import chalk from "chalk";
import type { TokenPayloadV1 } from "@signed-license/sdk";
import { resolve } from "node:path";
import Table from "cli-table3";

export function formatKeygenSummaryTable(): string {
  const table = new Table({
    head: [chalk.cyan("Material"), chalk.cyan("What to do")],
    wordWrap: true,
  });
  table.push(
    [
      chalk.green("Public PEM"),
      "Set SIGNED_LICENSE_PUBLIC_KEY_PEM where apps verify tokens (runtime env, not source)",
    ],
    [
      chalk.yellow("Private PEM"),
      "Set env SIGNED_LICENSE_PRIVATE_KEY only on machines that mint tokens (never commit)",
    ],
  );
  return table.toString();
}

/** Body for Clack `note()` after keygen: summary table plus PEMs or “written to” paths. */
export function formatKeygenResultNote(opts: {
  readonly publicPem: string;
  readonly privatePem: string;
  readonly publicWrittenTo?: string;
  readonly privateWrittenTo?: string;
}): string {
  const rows: string[] = [formatKeygenSummaryTable(), ""];
  if (opts.publicWrittenTo) {
    rows.push(chalk.green(`Public key written to ${resolve(opts.publicWrittenTo)}`));
  } else {
    rows.push(chalk.bold.green("Public key (PEM)"));
    rows.push(chalk.dim(opts.publicPem.trimEnd()));
  }
  rows.push("");
  if (opts.privateWrittenTo) {
    rows.push(chalk.yellow(`Private key written to ${resolve(opts.privateWrittenTo)}`));
  } else {
    rows.push(chalk.bold.yellow("Private key (PEM)"));
    rows.push(chalk.dim(opts.privatePem.trimEnd()));
  }
  rows.push("");
  rows.push(chalk.dim("Example: ") + chalk.dim.italic("export SIGNED_LICENSE_PRIVATE_KEY=$'…'"));
  return rows.join("\n");
}

/**
 * Second Clack **`note()`** body after keygen: numbered outline (env setup → CLI).
 * Shown separately from the key-material panel so feedback and “what’s next” stay distinct.
 */
export function formatKeygenNextStepsNote(): string {
  const d = chalk.dim;
  const b = chalk.bold;
  const lines: string[] = [
    d("Once keys are saved, work through the following."),
    "",
    b("1.") + " " + chalk.cyan("Verification") + d(" — apps and CI that check tokens"),
    d("   Set ") +
      b("SIGNED_LICENSE_PUBLIC_KEY_PEM") +
      d(" to the public PEM (inline or from the file you wrote)."),
    "",
    b("2.") + " " + chalk.yellow("Minting") + d(" — only on hosts that sign tokens"),
    d("   Set ") +
      b("SIGNED_LICENSE_PRIVATE_KEY") +
      d(" to the PKCS#8 PEM. Never commit it or paste it in tickets."),
    "",
    b("3.") + " " + chalk.green("CLI quick reference"),
    d("   • ") +
      b("signed-license mint") +
      d(" — issue a token (private key via env or ") +
      b("--private-key") +
      d(")."),
    d("   • ") +
      b("signed-license verify") +
      d(" — validate signature using ") +
      b("SIGNED_LICENSE_PUBLIC_KEY_PEM") +
      d("."),
    d("   • ") +
      b("signed-license decode") +
      d(" — print payload fields only (no signature check)."),
  ];
  return lines.join("\n");
}

export function formatPayloadTable(payload: Record<string, unknown>): string {
  const table = new Table({
    head: [chalk.cyan("Field"), chalk.cyan("Value")],
    wordWrap: true,
  });
  for (const [key, value] of Object.entries(payload)) {
    table.push([key, value === undefined ? chalk.dim("—") : String(value)]);
  }
  return table.toString();
}

function formatEpochField(seconds: number): string {
  const iso = new Date(seconds * 1000).toISOString();
  return `${iso} (${seconds} unix)`;
}

/** Pretty table for a verified or decoded {@link TokenPayloadV1} (nested `sig` as JSON). */
export function formatTokenPayloadV1Table(payload: TokenPayloadV1): string {
  const table = new Table({
    head: [chalk.cyan("Field"), chalk.cyan("Value")],
    wordWrap: true,
  });
  table.push(["v", String(payload.v)]);
  if (payload.ver !== undefined) table.push(["ver", payload.ver]);
  if (payload.label !== undefined) table.push(["label", payload.label]);
  if (payload.sub !== undefined) table.push(["sub", payload.sub]);
  if (payload.scopes !== undefined) {
    table.push(["scopes", payload.scopes.length > 0 ? payload.scopes.join(", ") : "—"]);
  }
  if (payload.exp !== undefined) {
    table.push(["exp", formatEpochField(payload.exp)]);
  } else {
    table.push([
      "exp",
      "— not set — mint with --exp (e.g. 30d) or set expiry in the interactive prompt",
    ]);
  }
  if (payload.iat !== undefined) {
    table.push(["iat", formatEpochField(payload.iat)]);
  }
  if (payload.sig !== undefined) {
    table.push(["sig", JSON.stringify(payload.sig)]);
  }
  return table.toString();
}

export function formatMintTokenTable(token: string): string {
  const table = new Table({
    head: [chalk.green.bold("Token")],
    wordWrap: true,
  });
  table.push([chalk.greenBright(token)]);
  return table.toString();
}
