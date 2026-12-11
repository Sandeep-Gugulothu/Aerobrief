import fs from "node:fs";
import path from "node:path";
import { Database, type Connection } from "@relate/relate";

const DEFAULT_STORE_PATH = "./relate-store/aerobrief-sandeep.rl";

function resolveStorePath(): string {
  const configured = process.env.RELATE_STORE_PATH || DEFAULT_STORE_PATH;
  const resolved = path.resolve(/*turbopackIgnore: true*/ process.cwd(), configured);

  // On Vercel serverless, the deployment bundle is read-only; open a writable copy in /tmp.
  if (process.env.VERCEL === "1") {
    const tmpPath = path.join("/tmp", path.basename(resolved));
    if (!fs.existsSync(tmpPath)) {
      if (!fs.existsSync(resolved)) {
        throw new Error(
          `Relate seed store was not included in the Vercel function bundle: ${resolved}. ` +
            "Check outputFileTracingIncludes and RELATE_STORE_PATH.",
        );
      }
      fs.copyFileSync(resolved, tmpPath);
    }
    return tmpPath;
  }

  fs.mkdirSync(path.dirname(resolved), { recursive: true });
  return resolved;
}

const globalForRelate = globalThis as unknown as {
  __aerobriefDb?: Database;
  __aerobriefConn?: Connection;
};

export function getRelateDb(): Database {
  if (!globalForRelate.__aerobriefDb) {
    const storePath = resolveStorePath();
    globalForRelate.__aerobriefDb = Database.open(storePath);
  }
  return globalForRelate.__aerobriefDb;
}

export function getRelateConnection(): Connection {
  if (!globalForRelate.__aerobriefConn) {
    globalForRelate.__aerobriefConn = getRelateDb().connect();
  }
  return globalForRelate.__aerobriefConn;
}

export function checkpointRelate(): void {
  if (globalForRelate.__aerobriefDb) {
    globalForRelate.__aerobriefDb.checkpoint();
  }
}
