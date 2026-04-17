import { confirm, group, intro, isCancel, isCI, outro, text } from "@clack/prompts";
import { Effect } from "effect";

export function isInteractive(): boolean {
  return Boolean(
    process.stdin.isTTY &&
    process.stdout.isTTY &&
    !isCI() &&
    process.env.SIGNED_LICENSE_NO_CLACK !== "1" &&
    process.env.BASIC_AUTH_NO_CLACK !== "1",
  );
}

export const clackIntro = (title: string) =>
  Effect.sync(() => {
    intro(title);
  });

export const clackOutro = (message?: string) =>
  Effect.sync(() => {
    outro(message ?? "");
  });

export function promptText(message: string, opts?: { placeholder?: string }) {
  return Effect.tryPromise(async () => {
    const v = await text({ message, placeholder: opts?.placeholder });
    if (isCancel(v)) process.exit(0);
    return typeof v === "string" ? v.trim() : "";
  });
}

export function promptConfirm(
  message: string,
  opts?: { initialValue?: boolean },
): Effect.Effect<boolean, never, never> {
  return Effect.tryPromise(async () => {
    const v = await confirm({ message, initialValue: opts?.initialValue ?? false });
    if (isCancel(v)) process.exit(0);
    return v === true;
  });
}

export type KeygenPathFields = {
  readonly publicPath: string;
  readonly privatePath: string;
};

export function promptKeygenPaths(opts: {
  readonly defaultPublic: string;
  readonly defaultPrivate: string;
}): Effect.Effect<KeygenPathFields, never, never> {
  return Effect.tryPromise(async () => {
    const result = await group(
      {
        publicPath: () =>
          text({
            message: "Public key PEM file",
            placeholder: opts.defaultPublic,
            defaultValue: opts.defaultPublic,
          }),
        privatePath: () =>
          text({
            message: "Private key PEM file",
            placeholder: opts.defaultPrivate,
            defaultValue: opts.defaultPrivate,
          }),
      },
      {
        onCancel: () => {
          process.exit(0);
        },
      },
    );
    return {
      publicPath: typeof result.publicPath === "string" ? result.publicPath : opts.defaultPublic,
      privatePath:
        typeof result.privatePath === "string" ? result.privatePath : opts.defaultPrivate,
    };
  });
}

export type MintPromptFields = {
  readonly label: string;
  readonly expRaw: string;
};

export function promptMintFields(): Effect.Effect<MintPromptFields, never, never> {
  return Effect.tryPromise(async () => {
    const result = await group(
      {
        label: () =>
          text({
            message: "Label (optional)",
            placeholder: "e.g. alpha tester or email",
          }),
        expRaw: () =>
          text({
            message: "Expiry (optional)",
            placeholder: "e.g. 30d, 2h, 7d, 2 weeks — or leave empty",
          }),
      },
      {
        onCancel: () => {
          process.exit(0);
        },
      },
    );
    return {
      label: typeof result.label === "string" ? result.label : "",
      expRaw: typeof result.expRaw === "string" ? result.expRaw : "",
    };
  });
}
