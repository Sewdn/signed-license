#!/usr/bin/env node
/**
 * Builds self-contained folders under `.npm-publish/` for npm registry publication.
 * Workspace packages use `@signed-license/*`; published artifacts use `@sewdn/signed-license` and `@sewdn/signed-license-cli`.
 */
import {
  cpSync,
  mkdirSync,
  readdirSync,
  readFileSync,
  rmSync,
  statSync,
  writeFileSync,
} from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { execSync } from "node:child_process";

const __dirname = dirname(fileURLToPath(import.meta.url));
const ROOT = join(__dirname, "..");
const STAGING = join(ROOT, ".npm-publish");
const INTERNAL_SDK = "@signed-license/sdk";
const PUBLISHED_SDK = "@sewdn/signed-license";
const PUBLISHED_CLI = "@sewdn/signed-license-cli";

function readJson(path) {
  return JSON.parse(readFileSync(path, "utf8"));
}

function writeJson(path, data) {
  writeFileSync(path, `${JSON.stringify(data, null, 2)}\n`);
}

function copyTree(src, dest) {
  cpSync(src, dest, { recursive: true });
}

function walkFiles(dir, out = []) {
  for (const name of readdirSync(dir)) {
    const p = join(dir, name);
    const st = statSync(p);
    if (st.isDirectory()) walkFiles(p, out);
    else out.push(p);
  }
  return out;
}

function rewriteCliDistImports(cliDist) {
  for (const file of walkFiles(cliDist)) {
    const isEmit = file.endsWith(".d.ts") || /\.(js|mjs|cjs|map)$/.test(file);
    if (!isEmit) continue;
    let text = readFileSync(file, "utf8");
    if (!text.includes(INTERNAL_SDK)) continue;
    text = text.replaceAll(INTERNAL_SDK, PUBLISHED_SDK);
    writeFileSync(file, text);
  }
}

function pickSdkPublishManifest(srcPkg) {
  const { name: _n, private: _p, scripts: _s, devDependencies: _d, ...rest } = srcPkg;
  return {
    name: PUBLISHED_SDK,
    ...rest,
    publishConfig: { access: "public" },
  };
}

function pickCliPublishManifest(srcPkg, sdkVersion) {
  const deps = { ...srcPkg.dependencies };
  delete deps[INTERNAL_SDK];
  deps[PUBLISHED_SDK] = sdkVersion;
  const {
    name: _n,
    private: _p,
    scripts: _s,
    devDependencies: _d,
    dependencies: _depsOld,
    ...rest
  } = srcPkg;
  return {
    name: PUBLISHED_CLI,
    ...rest,
    dependencies: deps,
    description: `CLI to generate Ed25519 keys, mint signed tokens, and verify tokens (companion to ${PUBLISHED_SDK}).`,
    publishConfig: { access: "public" },
  };
}

function main() {
  const skipBuild = process.argv.includes("--skip-build");
  if (!skipBuild) {
    execSync("bun run build:publishable", { cwd: ROOT, stdio: "inherit" });
  }

  rmSync(STAGING, { recursive: true, force: true });

  const sdkRoot = join(ROOT, "packages", "sdk");
  const cliRoot = join(ROOT, "apps", "cli");
  const sdkPkg = readJson(join(sdkRoot, "package.json"));
  const cliPkg = readJson(join(cliRoot, "package.json"));
  const version = sdkPkg.version;
  if (cliPkg.version !== version) {
    throw new Error(
      `Version mismatch: packages/sdk is ${version}, apps/cli is ${cliPkg.version}. Align before staging.`,
    );
  }

  const outSdk = join(STAGING, "signed-license");
  const outCli = join(STAGING, "signed-license-cli");
  mkdirSync(outSdk, { recursive: true });
  mkdirSync(outCli, { recursive: true });

  copyTree(join(sdkRoot, "dist"), join(outSdk, "dist"));
  copyTree(join(cliRoot, "dist"), join(outCli, "dist"));
  rewriteCliDistImports(join(outCli, "dist"));

  copyTree(join(cliRoot, "bin"), join(outCli, "bin"));

  cpSync(join(sdkRoot, "README.md"), join(outSdk, "README.md"));
  cpSync(join(cliRoot, "README.md"), join(outCli, "README.md"));

  writeJson(join(outSdk, "package.json"), pickSdkPublishManifest(sdkPkg));
  writeJson(join(outCli, "package.json"), pickCliPublishManifest(cliPkg, version));

  console.log(
    `Staged npm packages at ${STAGING}/signed-license and ${STAGING}/signed-license-cli (version ${version}).`,
  );
}

main();
