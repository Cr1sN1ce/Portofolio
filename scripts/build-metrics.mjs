import { readdir, readFile, stat } from "node:fs/promises";
import { join } from "node:path";
import { gzipSync } from "node:zlib";

const totals = {};
let bytes = 0;
let productionBytes = 0;
const walk = async path => {
  for (const entry of await readdir(path,{withFileTypes:true})) {
    if (entry.name === "cache" && path === ".next") continue;
    const file = join(path,entry.name);
    if (entry.isDirectory()) await walk(file);
    else if (entry.isFile()) {
      const size = (await stat(file)).size;
      bytes += size;
      if (!file.startsWith(".next/dev/")) productionBytes += size;
      if (!file.startsWith(".next/static/")) continue;
      const group = file.match(/\.(js|css|woff2)$/)?.[1] ?? "other";
      const metric = totals[group] ??= {files:0,bytes:0,gzipBytes:0};
      metric.files++;
      metric.bytes += size;
      metric.gzipBytes += gzipSync(await readFile(file)).length;
    }
  }
};
await walk(".next");
console.log(JSON.stringify({buildBytesExcludingCache:bytes,productionBytesExcludingCacheAndDev:productionBytes,static:totals},null,2));
