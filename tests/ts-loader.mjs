import { existsSync } from "node:fs";
import { fileURLToPath, pathToFileURL } from "node:url";
import path from "node:path";

const PROJECT_ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");

export async function resolve(specifier, context, nextResolve) {
  if (specifier === "server-only") {
    return { shortCircuit: true, url: "data:text/javascript,export default {};" };
  }

  if (specifier.startsWith("next/") && !specifier.endsWith(".js")) {
    try {
      return await nextResolve(`${specifier}.js`, context);
    } catch {}
  }

  let mapped = specifier;
  if (mapped.startsWith("@/")) {
    mapped = pathToFileURL(path.join(PROJECT_ROOT, "src", mapped.slice(2))).href;
  }

  if (mapped.startsWith(".") || mapped.startsWith("file://")) {
    const base = mapped.startsWith("file://")
      ? fileURLToPath(mapped)
      : path.resolve(path.dirname(fileURLToPath(context.parentURL)), mapped);
    for (const candidate of [base, `${base}.ts`, `${base}.tsx`, path.join(base, "index.ts")]) {
      if (existsSync(candidate) && !candidate.endsWith(path.sep)) {
        try {
          // Ensure it's a file, not a directory
          if (candidate.endsWith(".ts") || candidate.endsWith(".tsx") || candidate.endsWith(".js") || candidate.endsWith(".mjs")) {
            return nextResolve(pathToFileURL(candidate).href, context);
          }
        } catch {
          // ignore
        }
      }
    }
  }

  return nextResolve(mapped, context);
}
