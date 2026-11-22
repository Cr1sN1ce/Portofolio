import { readFile, writeFile } from "node:fs/promises";
import { resolve } from "node:path";
import { pathToFileURL } from "node:url";

// The legacy file is a trusted local source. Import it as a data-only ESM module.
const source = await readFile(resolve(process.argv[2] ?? "../Language/projects.js"), "utf8");
const { default: projects } = await import(`data:text/javascript;base64,${Buffer.from(source + "\nexport default PROJECTS;").toString("base64")}`);
const ids = new Set();
const result = projects.map(sourceProject => {
  const project = {...sourceProject};
  delete project.emoji;
  if (!/^[a-z0-9-]+$/.test(project.id) || ids.has(project.id)) throw new Error("Invalid or duplicate legacy ID");
  ids.add(project.id);
  return project;
});
const output = new URL("../src/content/legacy-projects.json", pathToFileURL(import.meta.filename));
await writeFile(output, JSON.stringify(result, null, 2) + "\n");
