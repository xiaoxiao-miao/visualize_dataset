import fs from "fs";
import path from "path";

export const LOCAL_BASE = process.env.LOCAL_DATASET_BASE_PATH
  ? path.resolve(process.env.LOCAL_DATASET_BASE_PATH)
  : "";

const LOCAL_PREFIX = "local:";

export function isLocalRepoId(repoId: string): boolean {
  return repoId.startsWith(LOCAL_PREFIX);
}

// "local:lerobot/pusht", "meta/info.json" → LOCAL_BASE/lerobot/pusht/meta/info.json
export function resolveLocalPath(repoId: string, filePath: string): string {
  const actualRepoId = repoId.startsWith(LOCAL_PREFIX)
    ? repoId.slice(LOCAL_PREFIX.length)
    : repoId;
  // Split on forward slash so it works cross-platform
  const parts = [...actualRepoId.split("/"), ...filePath.split("/")];
  return path.join(LOCAL_BASE, ...parts);
}

export function readLocalJson<T>(repoId: string, filePath: string): T {
  const fullPath = resolveLocalPath(repoId, filePath);
  if (!fs.existsSync(fullPath)) {
    throw new Error(
      `Local dataset file not found: ${fullPath}\n` +
        `Check that LOCAL_DATASET_BASE_PATH is set correctly.`,
    );
  }
  const content = fs.readFileSync(fullPath, "utf8");
  return JSON.parse(content) as T;
}

// For local parquet files — reads entire file into an ArrayBuffer.
// Parquet files in LeRobot datasets are typically a few MB, so this is fine.
export function readLocalFileAsArrayBuffer(filePath: string): ArrayBuffer {
  const fullPath = path.join(LOCAL_BASE, ...filePath.split("/"));
  if (!fs.existsSync(fullPath)) {
    throw new Error(`Local file not found: ${fullPath}`);
  }
  const nodeBuffer = fs.readFileSync(fullPath);
  return nodeBuffer.buffer.slice(
    nodeBuffer.byteOffset,
    nodeBuffer.byteOffset + nodeBuffer.byteLength,
  ) as ArrayBuffer;
}
