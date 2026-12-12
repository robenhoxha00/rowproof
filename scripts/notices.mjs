import { readdir, readFile, writeFile } from "node:fs/promises";

// Include transitive runtime dependencies and locally served fonts. Fail the
// build if a new package needs a different attribution or license file.
const lock = JSON.parse(await readFile("package-lock.json", "utf8"));
const notices = [await readFile("public/shadcn-LICENSE.md", "utf8")];
for (const [path, pkg] of Object.entries(lock.packages)) {
  if (!path || pkg.dev) continue;
  const filename = (await readdir(path)).find((file) =>
    /^license(\.md|\.txt)?$/i.test(file),
  );
  if (!filename) throw Error("Missing license for " + path);
  let license = await readFile(path + "/" + filename, "utf8");
  if (path.endsWith("/tslib"))
    license += await readFile(path + "/CopyrightNotice.txt", "utf8");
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
