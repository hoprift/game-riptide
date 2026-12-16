#!/usr/bin/env node
// npm run forma:status: Forma availability, maps (legacy or migrated world@revision), legacy findings per map,
// declared runtime exceptions and runtime files. Read only.
import { ROOT, loadConfig, scanProject, readBaseline, diffBaseline, formaInfo, validatePack } from "./lib.mjs"

const config = loadConfig(ROOT)
const forma = formaInfo(ROOT, config)
const { files, findings } = scanProject(ROOT, config)
const d = diffBaseline(findings, readBaseline(ROOT, config))
console.log("Forma: " + (forma.available ? (forma.version ?? "?") + " at " + forma.path : "not available (builds use the committed exports)") + " · project " + config.projectId)
console.log("Maps:")
for (const m of config.maps) {
    const legacy = d.legacy.filter((x) => x.map === m.id).length
    let pack = ""
    if (m.status === "migrated") {
        const r = validatePack(ROOT, config, m)
        pack = " · pack " + (r.errors.length ? r.errors.length + " errors" : "ok") + " (" + (m.pack ?? config.directories.worlds + "/" + m.id) + ")"
    }
    console.log("  " + m.id.padEnd(10) + (m.status ?? "legacy").padEnd(9) + (m.world ? m.world.id + "@" + m.world.revision : "-") + pack + " · legacy findings " + legacy)
}
const other = d.legacy.filter((x) => !config.maps.some((m) => m.id === x.map))
if (other.length) console.log("  other files: " + [...new Set(other.map((x) => x.file))].join(", ") + " (" + other.length + " legacy findings)")
console.log("Compliance: " + d.fresh.length + " new · " + d.legacy.length + " legacy · " + d.stale.length + " fixed baseline entries")
console.log("Runtime exceptions:")
for (const e of config.runtimeExceptions ?? []) console.log("  " + e.id + " (" + e.category + ", " + e.target + "): " + d.allowed.filter((a) => a.exception === e.id).length + " code sites")
console.log("Runtime files (not scanned): " + files.filter((f) => f.kind === "runtime").length + " · unclassified (scanned): " + files.filter((f) => f.kind === "unclassified").map((f) => f.file).join(", "))
