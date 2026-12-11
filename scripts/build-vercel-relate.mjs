import { spawnSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { createRequire } from "node:module";

if (process.env.VERCEL !== "1") {
  console.log("Skipping Vercel-specific Relate build.");
  process.exit(0);
}

if (process.platform !== "linux") {
  throw new Error("The Vercel Relate build must run on Linux.");
}

const require = createRequire(import.meta.url);
const relateManifestPath = require.resolve("@relate/relate/package.json");
const relateRequire = createRequire(relateManifestPath);
const relatePackage = relateRequire("./package.json");
const platformPackageName = `@relate/relate-linux-${process.arch}`;
let platformPackagePath;

try {
  platformPackagePath = path.dirname(relateRequire.resolve(`${platformPackageName}/package.json`));
} catch (error) {
  if (error?.code !== "MODULE_NOT_FOUND") throw error;

  // Vercel may omit optional dependencies. Relate's loader only needs this
  // package manifest to discover the C ABI library in its lib/ directory.
  platformPackagePath = path.resolve(path.dirname(relateManifestPath), "..", `relate-linux-${process.arch}`);
  fs.mkdirSync(platformPackagePath, { recursive: true });
  fs.writeFileSync(
    path.join(platformPackagePath, "package.json"),
    `${JSON.stringify({ name: platformPackageName, version: relatePackage.version }, null, 2)}\n`,
  );
}

const packagedLibraryPath = path.join(platformPackagePath, "lib", "librelate_ffi.so");
const buildRoot = fs.mkdtempSync(path.join(os.tmpdir(), "aerovest-relate-build-"));
const sourcePath = path.join(buildRoot, "relate");

function run(command, args, options = {}) {
  const result = spawnSync(command, args, {
    stdio: "inherit",
    ...options,
  });

  if (result.error) throw result.error;
  if (result.status !== 0) {
    throw new Error(`${command} ${args.join(" ")} exited with status ${result.status}`);
  }
}

function commandExists(command) {
  return spawnSync(command, ["--version"], { stdio: "ignore" }).status === 0;
}

try {
  const cargoBin = path.join(os.homedir(), ".cargo", "bin");
  if (!commandExists("rustup")) {
    console.log("Installing the Rust toolchain required to build Relate for Vercel's Linux image...");
    run("sh", [
      "-c",
      "curl --proto '=https' --tlsv1.2 -sSf https://sh.rustup.rs | sh -s -- -y --profile minimal",
    ]);
  }

  process.env.PATH = `${cargoBin}${path.delimiter}${process.env.PATH ?? ""}`;

  const tag = `v${relatePackage.version}`;
  console.log(`Building Relate ${relatePackage.version} for this Vercel Linux image...`);
  run("git", ["clone", "--depth", "1", "--branch", tag, "https://github.com/relatedb/relate.git", sourcePath]);
  run("cargo", ["build", "--locked", "--release", "-p", "relate-ffi"], { cwd: sourcePath });

  const builtLibraryPath = path.join(sourcePath, "target", "release", "librelate_ffi.so");
  if (!fs.existsSync(builtLibraryPath)) {
    throw new Error(`Relate build completed but did not produce ${builtLibraryPath}`);
  }

  fs.copyFileSync(builtLibraryPath, packagedLibraryPath);
  fs.chmodSync(packagedLibraryPath, 0o755);
  console.log(`Using Vercel-compatible Relate library: ${packagedLibraryPath}`);
} finally {
  fs.rmSync(buildRoot, { recursive: true, force: true });
}
