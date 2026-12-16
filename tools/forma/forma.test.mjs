// Forma compliance tooling: AST rules, baseline behaviour, pack validation, and the project itself (new violations
// make `npm test` fail just like `npm run forma:check` in the build).
import test from "node:test"
import assert from "node:assert/strict"
import fs from "node:fs"
import os from "node:os"
import path from "node:path"
import crypto from "node:crypto"
import { ROOT, loadConfig, scanSource, scanProject, readBaseline, diffBaseline, validatePack, globRe, classify } from "./lib.mjs"

const fixture = (n) => fs.readFileSync(new URL("./fixtures/" + n, import.meta.url), "utf8")

test("rules: every kind of static world content is found with file, line and rule", () => {
    const f = scanSource(fixture("static-map.js"), "static-map.js")
    const rules = new Set(f.map((x) => x.rule))
    for (const r of ["static-environment", "mesh-construction", "static-geometry", "static-placement", "geometry-merge", "collider-list", "placement-list", "procedural-layout", "direct-asset"]) assert.ok(rules.has(r), r + " not found")
    const solid = f.find((x) => x.rule === "collider-list")
    assert.equal(solid.line, 11)
    assert.equal(solid.excerpt, "solid(2,1.5,0,4,3,.2)")
    assert.equal(f.find((x) => x.rule === "direct-asset").line, 14)
})
test("rules: pack loading and declared runtime exceptions pass; unknown exceptions fail", () => {
    const ok = scanSource(fixture("runtime-ok.js"), "runtime-ok.js", { exceptions: [{ id: "yard-sparks" }] })
    assert.ok(ok.length > 0 && ok.every((x) => x.exception === "yard-sparks"), JSON.stringify(ok.filter((x) => !x.exception)))
    const bad = scanSource(fixture("runtime-ok.js"), "runtime-ok.js", { exceptions: [] })
    assert.ok(bad.some((x) => x.rule === "unknown-exception"))
    assert.ok(bad.some((x) => x.rule === "mesh-construction" && !x.exception))
})
test("baseline: single findings, stable when code moves, new findings in old files are detected", () => {
    const src = fixture("static-map.js")
    const before = scanSource(src, "m.js")
    const baseline = { format: "forma.baseline", entries: before.map((x) => ({ id: x.fingerprint, file: x.file, rule: x.rule })) }
    // Moved by 3 lines: still all legacy.
    const moved = scanSource("\n\n\n" + src, "m.js")
    assert.equal(diffBaseline(moved, baseline).fresh.length, 0)
    // One more collider in the same file: exactly one new finding.
    const more = scanSource(src.replace("solid(2,1.5,0,4,3,.2)", "solid(2,1.5,0,4,3,.2)\n  solid(9,1,9,1,2,1)"), "m.js")
    const d = diffBaseline(more, baseline)
    assert.equal(d.fresh.length, 1)
    assert.equal(d.fresh[0].excerpt, "solid(9,1,9,1,2,1)")
    // A duplicated identical line is a new finding too (occurrence index in the fingerprint).
    const dup = scanSource(src.replace("solid(2,1.5,0,4,3,.2)", "solid(2,1.5,0,4,3,.2)\n  solid(2,1.5,0,4,3,.2)"), "m.js")
    assert.equal(diffBaseline(dup, baseline).fresh.length, 1)
    // Removed code: the entry is stale (prune), nothing is new.
    const less = scanSource(src.replace("solid(2,1.5,0,4,3,.2)", ""), "m.js")
    assert.equal(diffBaseline(less, baseline).stale.length, 1)
})
test("config: globs and classes", () => {
    assert.ok(globRe("tools/forma/*.mjs").test("tools/forma/check.mjs"))
    assert.ok(globRe("node_modules/**").test("node_modules/a/b.js"))
    assert.ok(!globRe("*.js").test("a/b.js"))
    const c = loadConfig(ROOT)
    assert.equal(classify(c, "momiji.js").kind, "map")
    assert.equal(classify(c, "avatar.js").kind, "runtime")
    assert.equal(classify(c, "brand-new-level.js").kind, "unclassified")
})
test("packs: hashes, unlisted files, versions and runtime exception targets", () => {
    const root = fs.mkdtempSync(path.join(os.tmpdir(), "forma-pack-"))
    const dir = path.join(root, "public/worlds/yard")
    fs.mkdirSync(dir, { recursive: true })
    const files = { "colliders.json": JSON.stringify({ colliders: [{ id: "c1", c: [0, 1, 0], s: [1, 2, 1] }] }), "markers.json": JSON.stringify({ markers: [{ id: "sparks", kind: "emitter", position: [0, 0, 0] }] }) }
    for (const [n, t] of Object.entries(files)) fs.writeFileSync(path.join(dir, n), t)
    const hashes = Object.fromEntries(Object.entries(files).map(([n, t]) => [n, crypto.createHash("sha256").update(t).digest("hex")]))
    const manifest = { format: "forma.world.pack", version: 2, world: { id: "w", revision: 3 }, target: { project: "p", map: "yard" }, files: [...Object.keys(files), "manifest.json"], hashes, colliders: { count: 1 }, export: { reproducible: true }, dependencies: { assets: [] } }
    fs.writeFileSync(path.join(dir, "manifest.json"), JSON.stringify(manifest))
    const config = { projectId: "p", runtime: { packFormat: "forma.world.pack", supportedPackVersions: [2] }, directories: { worlds: "public/worlds" }, runtimeExceptions: [{ id: "yard-sparks", map: "yard", target: "marker:sparks" }] }
    const map = { id: "yard", status: "migrated", world: { id: "w", revision: 3 } }
    assert.deepEqual(validatePack(root, config, map).errors, [])
    fs.appendFileSync(path.join(dir, "colliders.json"), " ")
    assert.match(validatePack(root, config, map).errors.join("\n"), /colliders.json does not match manifest.hashes/)
    fs.writeFileSync(path.join(dir, "colliders.json"), files["colliders.json"])
    fs.writeFileSync(path.join(dir, "extra.glb"), "x")
    assert.match(validatePack(root, config, map).errors.join("\n"), /extra.glb is not part of the export/)
    fs.rmSync(path.join(dir, "extra.glb"))
    assert.match(validatePack(root, config, { ...map, world: { id: "w", revision: 4 } }).errors.join("\n"), /pins w@4/)
    assert.match(validatePack(root, { ...config, runtimeExceptions: [{ id: "x", map: "yard", target: "marker:gone" }] }, map).errors.join("\n"), /marker:gone is not in the export/)
    assert.match(validatePack(root, { ...config, runtime: { ...config.runtime, supportedPackVersions: [1] } }, map).errors.join("\n"), /pack version 2 is not supported/)
})
test("project: no new static-world violations and valid exports (same gate as the build)", () => {
    const config = loadConfig(ROOT)
    const { findings } = scanProject(ROOT, config)
    const d = diffBaseline(findings, readBaseline(ROOT, config))
    assert.deepEqual(d.fresh.map((f) => f.file + ":" + f.line + " " + f.rule), [], "New violations: run npm run forma:check")
    for (const m of config.maps.filter((x) => x.status === "migrated")) assert.deepEqual(validatePack(ROOT, config, m).errors, [], "Pack of " + m.id)
})
