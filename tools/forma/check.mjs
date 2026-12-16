#!/usr/bin/env node
// npm run forma:check [-- --json] [-- --prune] [-- --init]
// AST compliance check: fails on every static-world violation that is not in the versioned baseline.
//   --prune  remove baseline entries that no longer occur (after a migration); never adds entries
//   --init   create the baseline once, when none exists (first adoption only)
import fs from "node:fs"
import path from "node:path"
import { ROOT, loadConfig, scanProject, readBaseline, writeBaseline, diffBaseline, committedBaseline, formatFinding } from "./lib.mjs"

const args = new Set(process.argv.slice(2))
const config = loadConfig(ROOT)
const { files, findings } = scanProject(ROOT, config)
let baseline = readBaseline(ROOT, config)

if (args.has("--init")) {
    if (baseline) {
        console.error("forma:check --init refused: " + config.compliance.baseline + " exists. The baseline never grows; fix new findings in Forma.")
        process.exit(1)
    }
    const doc = writeBaseline(ROOT, config, findings.filter((f) => !f.exception))
    console.log("Created " + config.compliance.baseline + " with " + doc.entries.length + " legacy findings.")
    process.exit(0)
}
const d = diffBaseline(findings, baseline)
if (args.has("--prune")) {
    if (!baseline) (console.error("No baseline to prune."), process.exit(1))
    const keep = baseline.entries.filter((e) => !d.stale.some((s) => s.id === e.id))
    fs.writeFileSync(path.join(ROOT, config.compliance.baseline), JSON.stringify({ ...baseline, entries: keep }, null, 1) + "\n")
    console.log("Pruned " + d.stale.length + " stale baseline entries, " + keep.length + " remain.")
    baseline = { ...baseline, entries: keep }
    d.stale = []
}
// The working baseline may only shrink against the committed one.
const head = committedBaseline(ROOT, config)
const grown = head && baseline ? baseline.entries.filter((e) => !head.entries.some((h) => h.id === e.id)) : []
const scanned = files.filter((f) => f.kind === "map" || f.kind === "unclassified").length

if (args.has("--json")) {
    console.log(JSON.stringify({ ok: !d.fresh.length && !grown.length, scanned, new: d.fresh, legacy: d.legacy.length, allowed: d.allowed.map((a) => ({ file: a.file, line: a.line, rule: a.rule, exception: a.exception })), stale: d.stale.length, grown }, null, 1))
} else {
    for (const f of d.fresh) console.error(formatFinding(f) + "\n")
    for (const g of grown) console.error(config.compliance.baseline + ": entry " + g.id + " (" + g.file + " " + g.rule + ") is not in the committed baseline. The baseline never grows: fix the code in Forma instead.\n")
    const byMap = {}
    for (const l of d.legacy) byMap[l.map ?? l.file] = (byMap[l.map ?? l.file] ?? 0) + 1
    console.log(
        "forma:check  " +
            scanned +
            " files scanned · " +
            d.fresh.length +
            " new · " +
            d.legacy.length +
            " legacy (" +
            (Object.entries(byMap)
                .map(([k, v]) => k + " " + v)
                .join(", ") || "none") +
            ") · " +
            d.allowed.length +
            " declared runtime exceptions" +
            (d.stale.length ? " · " + d.stale.length + " fixed baseline entries (remove with npm run forma:check -- --prune)" : "")
    )
    if (!baseline) console.log("No baseline: every finding counts as new.")
}
process.exit(d.fresh.length || grown.length ? 1 : 0)
