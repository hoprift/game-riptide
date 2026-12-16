#!/usr/bin/env node
// npm run forma:validate [-- --offline] [-- --json]
// Exported map packs: manifest, versions, SHA-256 of every file, colliders, markers, runtime exceptions and pinned
// revisions. Works without Forma. With Forma available (FORMA_HOME or forma.path) and without --offline it also checks
// the Forma version, the pinned world revision and asset revisions, and that a fresh export is byte-identical.
import fs from "node:fs"
import path from "node:path"
import { parseAst } from "rolldown/parseAst"
import { ROOT, loadConfig, validatePack, formaInfo, versionAtLeast, reexportMatches } from "./lib.mjs"

const args = new Set(process.argv.slice(2))
const config = loadConfig(ROOT)
const forma = args.has("--offline") ? { available: false, skipped: true } : formaInfo(ROOT, config)
const report = { forma: { available: forma.available, path: forma.path, version: forma.version }, maps: [] }
let errors = 0
if (forma.available && config.forma.minVersion && !versionAtLeast(forma.version, config.forma.minVersion)) {
    report.forma.error = "Forma " + forma.version + " is older than " + config.forma.minVersion
    errors++
}
for (const map of config.maps) {
    if (map.status !== "migrated") {
        report.maps.push({ id: map.id, status: map.status ?? "legacy" })
        continue
    }
    if (!map.world?.id || !map.world?.revision) {
        report.maps.push({ id: map.id, status: map.status, errors: ["forma.config.json: migrated map needs world {id, revision}"] })
        errors++
        continue
    }
    const r = validatePack(ROOT, config, map)
    // The map modules must load this pack through the runtime shipped inside it.
    const packDir = (map.pack ?? path.posix.join(config.directories.worlds, map.id)).replace(/^public\//, "")
    for (const mod of map.modules ?? []) {
        const src = fs.readFileSync(path.join(ROOT, mod), "utf8")
        const imports = parseAst(src).body.filter((n) => n.type === "ImportDeclaration").map((n) => path.posix.normalize(path.posix.join(path.posix.dirname(mod), n.source.value)))
        if (!imports.some((i) => i === "public/" + packDir + "/forma-world.js")) r.errors.push(mod + " does not import public/" + packDir + "/forma-world.js (the runtime shipped in the pack)")
        if (!src.includes("/" + packDir + "/")) r.errors.push(mod + " does not load the pack /" + packDir + "/")
    }
    const entry = { id: map.id, status: map.status, world: map.world.id + "@" + map.world.revision, ...r.info, errors: r.errors, warnings: r.warnings }
    if (forma.available && r.manifest) {
        const libDir = process.env.FORMA_LIBRARY || path.join(forma.path, config.forma.library ?? "library")
        for (const d of r.manifest.dependencies?.assets ?? [])
            if (d.revision && !fs.existsSync(path.join(libDir, d.id + "." + d.revision + ".json"))) r.errors.push("Asset " + d.id + "@" + d.revision + " (" + (d.name ?? "") + ") is not in the Forma library " + libDir)
        if (!args.has("--no-reexport")) {
            const x = reexportMatches(forma, config, map, r.manifest)
            entry.reexport = x.message
            if (!x.ok) r.errors.push(x.message)
        }
    }
    errors += r.errors.length
    report.maps.push(entry)
}
if (args.has("--json")) console.log(JSON.stringify(report, null, 1))
else {
    console.log("forma:validate  Forma " + (forma.available ? (forma.version ?? "?") + " at " + forma.path : forma.skipped ? "skipped (--offline)" : "not available: offline checks only"))
    if (report.forma.error) console.error("  " + report.forma.error)
    for (const m of report.maps) {
        if (!m.world) {
            console.log("  " + m.id + ": " + m.status + " (no Forma export yet)")
            continue
        }
        console.log("  " + m.id + ": " + m.world + " · " + (m.props ?? 0) + " props · " + (m.colliders ?? 0) + " colliders · " + (m.markers ?? 0) + " markers · " + (m.assets ?? 0) + " assets" + (m.reexport ? " · " + m.reexport : ""))
        for (const e of m.errors) console.error("    ERROR " + e)
        for (const w of m.warnings) console.log("    warn  " + w)
    }
}
process.exit(errors ? 1 : 0)
