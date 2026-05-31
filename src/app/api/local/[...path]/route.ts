// Serves files from LOCAL_DATASET_BASE_PATH for local dataset visualization.
// Supports Range requests so browsers can stream large video files efficiently.

import { NextRequest } from "next/server";
import fs from "fs";
import path from "path";
import { Readable } from "stream";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const LOCAL_BASE = process.env.LOCAL_DATASET_BASE_PATH
  ? path.resolve(process.env.LOCAL_DATASET_BASE_PATH)
  : "";

const CONTENT_TYPES: Record<string, string> = {
  ".mp4": "video/mp4",
  ".webm": "video/webm",
  ".json": "application/json",
  ".parquet": "application/octet-stream",
};

function resolveAndValidate(pathParts: string[]): string | null {
  if (!LOCAL_BASE) return null;
  const joined = pathParts.join("/");
  const fullPath = path.resolve(path.join(LOCAL_BASE, ...pathParts));
  const relative = path.relative(LOCAL_BASE, fullPath);
  // Reject path traversal: relative must not start with ".." and must not be absolute
  if (relative.startsWith("..") || path.isAbsolute(relative)) return null;
  if (!joined) return null;
  return fullPath;
}

function contentType(fullPath: string): string {
  const ext = path.extname(fullPath).toLowerCase();
  return CONTENT_TYPES[ext] ?? "application/octet-stream";
}

export async function GET(
  req: NextRequest,
  ctx: { params: Promise<{ path: string[] }> },
) {
  if (!LOCAL_BASE) {
    return new Response("LOCAL_DATASET_BASE_PATH is not configured", {
      status: 503,
    });
  }

  const { path: pathParts } = await ctx.params;
  const fullPath = resolveAndValidate(pathParts);
  if (!fullPath) return new Response("Forbidden", { status: 403 });

  if (!fs.existsSync(fullPath) || fs.statSync(fullPath).isDirectory()) {
    return new Response("Not Found", { status: 404 });
  }

  const stat = fs.statSync(fullPath);
  const fileSize = stat.size;
  const ct = contentType(fullPath);

  const rangeHeader = req.headers.get("range");
  if (rangeHeader) {
    const match = /bytes=(\d+)-(\d*)/.exec(rangeHeader);
    if (match) {
      const start = parseInt(match[1], 10);
      const end = match[2] ? parseInt(match[2], 10) : fileSize - 1;
      if (start > end || start >= fileSize) {
        return new Response("Range Not Satisfiable", {
          status: 416,
          headers: { "Content-Range": `bytes */${fileSize}` },
        });
      }
      const clampedEnd = Math.min(end, fileSize - 1);
      const chunkSize = clampedEnd - start + 1;
      const nodeStream = fs.createReadStream(fullPath, {
        start,
        end: clampedEnd,
      });
      const webStream = Readable.toWeb(nodeStream) as unknown as ReadableStream;
      return new Response(webStream, {
        status: 206,
        headers: {
          "Content-Range": `bytes ${start}-${clampedEnd}/${fileSize}`,
          "Accept-Ranges": "bytes",
          "Content-Length": chunkSize.toString(),
          "Content-Type": ct,
        },
      });
    }
  }

  const nodeStream = fs.createReadStream(fullPath);
  const webStream = Readable.toWeb(nodeStream) as unknown as ReadableStream;
  return new Response(webStream, {
    status: 200,
    headers: {
      "Content-Length": fileSize.toString(),
      "Content-Type": ct,
      "Accept-Ranges": "bytes",
    },
  });
}

export async function HEAD(
  req: NextRequest,
  ctx: { params: Promise<{ path: string[] }> },
) {
  if (!LOCAL_BASE) {
    return new Response(null, { status: 503 });
  }

  const { path: pathParts } = await ctx.params;
  const fullPath = resolveAndValidate(pathParts);
  if (!fullPath) return new Response(null, { status: 403 });

  if (!fs.existsSync(fullPath) || fs.statSync(fullPath).isDirectory()) {
    return new Response(null, { status: 404 });
  }

  const stat = fs.statSync(fullPath);
  const ct = contentType(fullPath);

  return new Response(null, {
    status: 200,
    headers: {
      "Content-Length": stat.size.toString(),
      "Content-Type": ct,
      "Accept-Ranges": "bytes",
    },
  });
}
