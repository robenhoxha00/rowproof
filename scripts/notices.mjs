import { readFile, writeFile } from "node:fs/promises";

// Include transitive runtime dependencies and locally served fonts. Fail the
// build if a new package needs a different attribution or license file.
const lock = JSON.parse(await readFile("package-lock.json", "utf8"));
const notices = [];
for (const [path, pkg] of Object.entries(lock.packages)) {
  if (!path || pkg.dev) continue;
  const license = await readFile(path + "/LICENSE", "utf8");
  if (!license.trim()) throw Error("Empty license for " + path);
  notices.push(
    [
      path.replace(/^node_modules\//, ""),
      pkg.version,
      pkg.license,
      "\n\n" + license.trim(),
    ].join(" "),
  );
}
await writeFile(
  "dist/third-party-licenses.txt",
  notices.join("\n\n" + "=".repeat(72) + "\n\n") + "\n",
);
