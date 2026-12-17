// Flatten the same shared modules that run in the browser into an upload directory.
import { mkdir, copyFile } from "node:fs/promises";
const out = process.argv[2];
if (!out) throw Error("Specificare una cartella temporanea");
for (const [name, deps] of Object.entries({
  "dd-table": ["party", "lobby", "combat"],
  "dd-campaign": ["campaignGenerator", "dm", "aiProvider"],
})) {
  const directory = out + "/" + name;
  await mkdir(directory, { recursive: true });
  await copyFile(
    "supabase/functions/" + name + "/index.ts",
    directory + "/index.ts",
  );
  await copyFile("supabase/memory.ts", directory + "/memory.ts");
  for (const dep of [
    ...new Set([
      ...deps,
      "atlas",
      "arena",
      "focus",
      "game",
      "effects",
      "rules",
      "progression",
      "gear",
      "encounters",
      "groupMagic",
      "features",
      "dice",
      "lobby",
      "party",
      "combat",
    ]),
  ])
    await copyFile("src/" + dep + ".ts", directory + "/" + dep + ".ts");
}
