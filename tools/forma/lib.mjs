// Forma compliance for Riptide: static 3D environments come only from Forma exports (AGENTS.md, docs/FORMA-WORKFLOW.md).
//
// scanSource()   AST rules (oxc parser shipped with Vite: rolldown/parseAst) on map and unclassified modules
// diffBaseline() new violations vs. the versioned legacy baseline (single findings, stable fingerprints)
// validatePack() exported forma.world.pack: manifest, versions, SHA-256 of every file, colliders, markers, exceptions
// formaInfo()    optional Forma checkout (FORMA_HOME or forma.path) for the integration check
import fs from "node:fs"
import path from "node:path"
import crypto from "node:crypto"
import { execFileSync } from "node:child_process"
import { parseAst } from "rolldown/parseAst"

export const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, "$1")), "../..")
export const rel = (root, f) => path.relative(root, f).replaceAll("\\", "/")

// ---------- Config ----------
export function loadConfig(root = ROOT) {
    const file = path.join(root, "forma.config.json")
    if (!fs.existsSync(file)) throw new Error("forma.config.json is missing in " + root)
    const c = JSON.parse(fs.readFileSync(file, "utf8"))
    if (c.format !== "forma.project") throw new Error("forma.config.json: format must be forma.project")
    for (const key of ["projectId", "forma", "runtime", "directories", "maps", "compliance"]) if (!c[key]) throw new Error("forma.config.json: " + key + " is missing")
    return c
}
/** Minimal glob: * within a path segment, ** across segments. */
export function globRe(glob) {
    const re = glob
        .split("/")
        .map((seg) => (seg === "**" ? "(?:.*/)?" : seg.replace(/[.+^${}()|[\]\\]/g, "\\$&").replaceAll("*", "[^/]*").replaceAll("?", "[^/]") + "/"))
        .join("")
        .replace(/\/$/, "")
        .replace(/\(\?:\.\*\/\)\?$/, ".*")
    return new RegExp("^" + re + "$")
}
const matches = (file, globs) => globs.some((g) => globRe(g).test(file))

/** Class of a source file: map (static world content, scanned), runtime (declared runtime code, not scanned), excluded or unclassified (scanned). */
export function classify(config, file) {
    const cc = config.compliance
    if (matches(file, cc.exclude ?? [])) return { kind: "excluded" }
    const map = config.maps.find((m) => (m.modules ?? []).includes(file))
    if (map || (cc.classes?.map ?? []).includes(file)) return { kind: "map", map: map?.id }
    for (const [glob, reason] of Object.entries(cc.classes?.runtime ?? {})) if (globRe(glob).test(file)) return { kind: "runtime", reason }
    return { kind: "unclassified" }
}
export function sourceFiles(root, config) {
    const out = []
    const walk = (dir) => {
        for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
            const f = path.join(dir, e.name)
            const r = rel(root, f)
            if (e.isDirectory()) {
                if (e.name === "node_modules" || e.name === ".git" || matches(r + "/x", config.compliance.exclude ?? [])) continue
                walk(f)
            } else if (/\.(m?js|ts)$/.test(e.name) && matches(r, config.compliance.scan ?? ["**/*.js"])) out.push(r)
        }
    }
    walk(root)
    return out.sort()
}

// ---------- Rules ----------
export const RULES = {
    "static-geometry": {
        message: "Static geometry built in game code",
        workflow: "Model the shape in Forma (library asset or world block/mesh) and load it from the world export.",
    },
    "mesh-construction": {
        message: "Mesh assembled in game code",
        workflow: "Place the object in the Forma world (props, blocks) and export; the game loads world.glb/props.glb.",
    },
    "geometry-merge": {
        message: "Geometry merged or batched in game code",
        workflow: "Forma's export batches and instances static content; edit the world and re-export.",
    },
    "placement-list": {
        message: "Static positions/sizes listed in game code",
        workflow: "Put the placements into the Forma world (world_edit / World workspace) instead of a coordinate table.",
    },
    "procedural-layout": {
        message: "Loop places static content",
        workflow: "Generate the layout in Forma (world_generate, generators, repeat) and export the result.",
    },
    "collider-list": {
        message: "Hand-written collider",
        workflow: "Colliders come from the Forma world (colliders.json); edit colliders in Forma.",
    },
    "static-placement": {
        message: "Literal transform of a static object",
        workflow: "Set the transform in Forma; the game reads positions from the export (markers, props).",
    },
    "static-environment": {
        message: "Static light, fog or background set in game code",
        workflow: "Set lights and environment in the Forma world (lights, environment); loadWorld applies them.",
    },
    "direct-asset": {
        message: "Static model file loaded directly instead of through a Forma world export",
        workflow: "Reference the asset from the Forma world (pinned ID@revision) and load the pack with loadWorld.",
    },
    "unknown-exception": {
        message: "forma-exception names no runtime exception of this map in forma.config.json",
        workflow: "Declare the runtime exception (id, map, category, target, reason) in forma.config.json or remove the directive.",
    },
}
const GEOMETRY = /^(?:Box|Plane|Circle|Cylinder|Cone|Sphere|Torus|TorusKnot|Ring|Lathe|Extrude|Shape|Tube|Capsule|Dodecahedron|Icosahedron|Octahedron|Tetrahedron|Polyhedron|Edges|Wireframe|Buffer)Geometry$/
const MESHES = /^(?:Mesh|InstancedMesh|BatchedMesh|Points|Line|LineSegments|LineLoop)$/
const LIGHTS = /^(?:DirectionalLight|HemisphereLight|AmbientLight|PointLight|SpotLight|RectAreaLight)$/
const ENV = /^(?:Fog|FogExp2)$/
const nameOf = (callee) => (!callee ? "" : callee.type === "Identifier" ? callee.name : callee.type === "MemberExpression" && !callee.computed ? callee.property.name : "")
const isNum = (n) => !!n && ((n.type === "Literal" && typeof n.value === "number") || (n.type === "UnaryExpression" && n.operator === "-" && isNum(n.argument)))
/** Number literal or arithmetic of number literals (no identifiers): a hard-coded value. */
const isConst = (n) => isNum(n) || (!!n && n.type === "BinaryExpression" && isConst(n.left) && isConst(n.right)) || (!!n && n.type === "ParenthesizedExpression" && isConst(n.expression))
const coordLike = (n) =>
    (n?.type === "ArrayExpression" && n.elements.filter(isConst).length >= 2) ||
    (n?.type === "ObjectExpression" && n.properties.filter((p) => p.type === "Property" && /^(x|y|z|w|h|d|position|size|at)$/.test(p.key?.name ?? p.key?.value) && (isConst(p.value) || coordLike(p.value))).length >= 2)
const memberPath = (n) => (n?.type === "MemberExpression" && !n.computed ? memberPath(n.object) + "." + n.property.name : n?.type === "Identifier" ? n.name : n?.type === "ThisExpression" ? "this" : "?")

function* walk(node, parent) {
    if (!node || typeof node.type !== "string") return
    yield [node, parent]
    for (const key in node) {
        if (key === "start" || key === "end" || key === "type") continue
        const v = node[key]
        if (Array.isArray(v)) for (const c of v) yield* walk(c, node)
        else if (v && typeof v.type === "string") yield* walk(v, node)
    }
}
// Iterating the data of a loaded Forma export (world.colliders, world.markers, world.lights) is consuming the pack.
const PACK_DATA = /^world\.(?:colliders|markers|lights)$/
const PLACE_CALLS = /^(?:add|put|solid|box|setMatrixAt|clone|place)$/
function placesContent(body, colliderCalls) {
    for (const [n] of walk(body)) {
        if (n.type === "NewExpression" && (MESHES.test(nameOf(n.callee)) || GEOMETRY.test(nameOf(n.callee)))) return true
        if (n.type === "CallExpression") {
            const nm = nameOf(n.callee)
            if (colliderCalls.includes(nm) || PLACE_CALLS.test(nm)) return true
            if (nm === "set" && /\.(position|scale|rotation)$/.test(memberPath(n.callee.object))) return true
        }
    }
    return false
}
function lineIndex(src) {
    const starts = [0]
    for (let i = 0; i < src.length; i++) if (src.charCodeAt(i) === 10) starts.push(i + 1)
    return (off) => {
        let lo = 0,
            hi = starts.length - 1
        while (lo < hi) {
            const mid = (lo + hi + 1) >> 1
            if (starts[mid] <= off) lo = mid
            else hi = mid - 1
        }
        return { line: lo + 1, col: off - starts[lo] + 1 }
    }
}
/** `// forma-exception: <id>` before a statement allows its content as a declared runtime exception. */
function directives(src) {
    const out = []
    src.split(/\r?\n/).forEach((l, i) => {
        const m = /^\s*\/\/\s*forma-exception:\s*([\w-]+)/.exec(l)
        if (m) out.push({ line: i + 1, id: m[1] })
    })
    return out
}

/**
 * Violations of one source file. Every finding: {rule, file, line, col, excerpt, fingerprint, exception?}.
 * Fingerprints do not contain line numbers: moving code keeps the baseline match, editing the offending code does not.
 */
export function scanSource(src, file, opts = {}) {
    const colliderCalls = opts.colliderCalls ?? ["solid", "box"]
    const exceptions = opts.exceptions ?? []
    const ast = parseAst(src, { lang: file.endsWith(".ts") ? "ts" : "js" })
    const pos = lineIndex(src)
    const found = []
    const add = (rule, node) => found.push({ rule, node })
    for (const [n, parent] of walk(ast)) {
        if (n.type === "NewExpression") {
            const nm = nameOf(n.callee)
            if (GEOMETRY.test(nm)) add("static-geometry", n)
            else if (MESHES.test(nm)) add("mesh-construction", n)
            else if (LIGHTS.test(nm) || ENV.test(nm)) add("static-environment", n)
            else if (nm === "Box3" && n.arguments.length) add("collider-list", n)
        } else if (n.type === "CallExpression") {
            const nm = nameOf(n.callee)
            if (/^merge(?:Buffer)?Geometries$/.test(nm) || /BufferGeometryUtils/.test(memberPath(n.callee))) add("geometry-merge", n)
            else if (colliderCalls.includes(nm) && n.callee.type === "Identifier" && n.arguments.filter(isConst).length >= 4) add("collider-list", n)
            else if (n.callee.type === "Identifier" && !colliderCalls.includes(nm) && n.arguments.filter(isConst).length >= 3 && n.arguments.some((a) => a.type === "Literal" && typeof a.value === "string")) add("static-placement", n)
            else if (nm === "set" && /\.(position|scale|rotation)$/.test(memberPath(n.callee.object)) && !/camera/i.test(memberPath(n.callee.object)) && n.arguments.length >= 2 && n.arguments.every(isConst)) add("static-placement", n)
            else if (nm === "loadAsync" || nm === "load" || nm === "parse") {
                const a = n.arguments[0]
                const text = a?.type === "Literal" ? String(a.value) : a?.type === "TemplateLiteral" ? a.quasis.map((q) => q.value.raw).join("${}") : a?.type === "BinaryExpression" ? src.slice(a.start, a.end) : ""
                if (/\.(glb|gltf)\b/i.test(text) && !/(^|\/)worlds\//.test(text)) add("direct-asset", n)
            }
        } else if (n.type === "AssignmentExpression" && /\.(background|fog|environment)$/.test(memberPath(n.left)) && /scene/i.test(memberPath(n.left))) {
            // new Fog/Color(...) on the right is reported once, here; plain resets (null, a variable) are runtime code.
            if (n.right.type === "NewExpression" && ENV.test(nameOf(n.right.callee))) continue
            if (!(n.right.type === "Identifier" || n.right.type === "Literal")) add("static-environment", n)
        } else if (n.type === "ArrayExpression" && n.elements.length >= 3 && n.elements.filter(coordLike).length >= 3 && !(parent?.type === "ArrayExpression" && parent.elements.filter(coordLike).length >= 3)) {
            add("placement-list", n)
        } else if (/^(?:For|ForOf|ForIn|While|DoWhile)Statement$/.test(n.type) && !(n.type === "ForOfStatement" && PACK_DATA.test(memberPath(n.right))) && placesContent(n.body, colliderCalls)) {
            add("procedural-layout", n)
        } else if (n.type === "CallExpression" && /^(forEach|map)$/.test(nameOf(n.callee)) && !PACK_DATA.test(memberPath(n.callee.object ?? {})) && /Function/.test(n.arguments[0]?.type ?? "") && placesContent(n.arguments[0].body, colliderCalls)) {
            add("procedural-layout", n)
        }
    }
    // Directives: the first statement starting after the comment line.
    const stmts = []
    for (const [n] of walk(ast)) if (/(Statement|Declaration)$/.test(n.type)) stmts.push(n)
    const allowed = []
    for (const d of directives(src)) {
        const s = stmts.filter((x) => pos(x.start).line > d.line).sort((a, b) => a.start - b.start || b.end - a.end)[0]
        const known = exceptions.find((e) => e.id === d.id)
        if (!known) found.push({ rule: "unknown-exception", node: { start: s?.start ?? 0, end: s?.start ?? 0 }, directive: d })
        else if (s) allowed.push({ ...d, start: s.start, end: s.end })
    }
    const counts = new Map()
    return found
        .map(({ rule, node }) => {
            const { line, col } = pos(node.start)
            const excerpt = src.slice(node.start, Math.min(node.end, node.start + 90)).replace(/\s+/g, " ")
            const norm = src.slice(node.start, node.end).replace(/\s+/g, "")
            const base = file + "|" + rule + "|" + crypto.createHash("sha1").update(norm).digest("hex").slice(0, 16)
            const k = (counts.get(base) ?? 0) + 1
            counts.set(base, k)
            const ex = rule === "unknown-exception" ? undefined : allowed.find((a) => node.start >= a.start && node.end <= a.end)
            return { rule, file, line, col, excerpt, fingerprint: crypto.createHash("sha1").update(base + "|" + k).digest("hex").slice(0, 20), ...(ex ? { exception: ex.id } : {}) }
        })
        .sort((a, b) => a.line - b.line || a.col - b.col)
}

/** Scan all scanned files of the project. Runtime and excluded files are listed, not scanned. */
export function scanProject(root = ROOT, config = loadConfig(root)) {
    const findings = []
    const files = []
    for (const f of sourceFiles(root, config)) {
        const cls = classify(config, f)
        files.push({ file: f, ...cls })
        if (cls.kind === "excluded" || cls.kind === "runtime") continue
        const ex = (config.runtimeExceptions ?? []).filter((e) => !cls.map || e.map === cls.map)
        try {
            for (const v of scanSource(fs.readFileSync(path.join(root, f), "utf8"), f, { exceptions: ex, colliderCalls: config.compliance.colliderCalls })) findings.push({ ...v, map: cls.map, kind: cls.kind })
        } catch (e) {
            findings.push({ rule: "parse-error", file: f, line: 1, col: 1, excerpt: String(e.message).slice(0, 120), fingerprint: "parse:" + f, map: cls.map, kind: cls.kind })
        }
    }
    return { files, findings }
}

// ---------- Baseline ----------
export function readBaseline(root, config) {
    const f = path.join(root, config.compliance.baseline)
    if (!fs.existsSync(f)) return undefined
    const b = JSON.parse(fs.readFileSync(f, "utf8"))
    if (b.format !== "forma.baseline") throw new Error(config.compliance.baseline + ": format must be forma.baseline")
    return b
}
export function writeBaseline(root, config, entries, note) {
    const doc = {
        format: "forma.baseline",
        version: 1,
        note: note ?? "Legacy violations that exist before the Forma migration. Never add entries: fix new findings in Forma. Remove a map's entries after its migration (npm run forma:check -- --prune).",
        entries: entries.map((e) => ({ id: e.fingerprint ?? e.id, file: e.file, rule: e.rule, map: e.map ?? null, line: e.line, excerpt: e.excerpt })).sort((a, b) => a.file.localeCompare(b.file) || a.line - b.line),
    }
    fs.writeFileSync(path.join(root, config.compliance.baseline), JSON.stringify(doc, null, 1) + "\n")
    return doc
}
/** Findings split into new (fail), legacy (in the baseline), allowed (declared exception) and stale baseline entries. */
export function diffBaseline(findings, baseline) {
    const known = new Set((baseline?.entries ?? []).map((e) => e.id))
    const seen = new Set(findings.map((f) => f.fingerprint))
    return {
        fresh: findings.filter((f) => !f.exception && !known.has(f.fingerprint)),
        legacy: findings.filter((f) => !f.exception && known.has(f.fingerprint)),
        allowed: findings.filter((f) => f.exception),
        stale: (baseline?.entries ?? []).filter((e) => !seen.has(e.id)),
    }
}
/** The committed baseline (HEAD). The working copy may only lose entries, never gain them. */
export function committedBaseline(root, config) {
    try {
        const text = execFileSync("git", ["show", "HEAD:" + config.compliance.baseline], { cwd: root, encoding: "utf8", stdio: ["ignore", "pipe", "ignore"] })
        return JSON.parse(text)
    } catch {
        return undefined
    }
}
export function formatFinding(f) {
    const r = RULES[f.rule] ?? { message: f.rule, workflow: "See docs/FORMA-WORKFLOW.md" }
    return f.file + ":" + f.line + ":" + f.col + "  " + f.rule + "  " + r.message + (f.map ? " (map " + f.map + ")" : "") + "\n    " + f.excerpt + "\n    Forma: " + r.workflow
}

// ---------- Packs ----------
const sha256 = (buf) => crypto.createHash("sha256").update(buf).digest("hex")
/** JSON chunk of a GLB (no Three.js needed). */
export function glbJson(buf) {
    if (buf.readUInt32LE(0) !== 0x46546c67) throw new Error("not a GLB")
    const len = buf.readUInt32LE(12)
    return JSON.parse(buf.subarray(20, 20 + len).toString("utf8"))
}
/** Prop IDs in props.glb (userData.ids of the instanced meshes, exported as glTF extras). */
export function propIds(buf) {
    const ids = new Set()
    for (const n of glbJson(buf).nodes ?? []) for (const id of n.extras?.ids ?? []) ids.add(id)
    return ids
}
/**
 * Validate one exported map pack against forma.config.json. Returns {errors, warnings, info}; every message names the
 * file and the Forma workflow to fix it. Nothing is rewritten here: a broken pack is fixed by exporting again.
 */
export function validatePack(root, config, map) {
    const errors = [],
        warnings = [],
        info = {}
    const dir = path.join(root, map.pack ?? path.join(config.directories.worlds, map.id))
    const where = rel(root, dir)
    const fix = " → export again from Forma: world_export {id:'" + (map.world?.id ?? "<world>") + "', revision:" + (map.world?.revision ?? "<rev>") + ", out:'" + where + "', reproducible:true, runtime:true}"
    const mf = path.join(dir, "manifest.json")
    if (!fs.existsSync(mf)) return { errors: [where + "/manifest.json missing (map " + map.id + ")" + fix], warnings, info }
    const m = JSON.parse(fs.readFileSync(mf, "utf8"))
    info.manifest = { world: m.world, version: m.version, files: m.files?.length }
    if (m.format !== config.runtime.packFormat) errors.push(where + "/manifest.json: format " + m.format + ", expected " + config.runtime.packFormat)
    if (!config.runtime.supportedPackVersions.includes(m.version)) errors.push(where + "/manifest.json: pack version " + m.version + " is not supported (" + config.runtime.supportedPackVersions.join(", ") + ")" + fix)
    if (map.world && (m.world?.id !== map.world.id || m.world?.revision !== map.world.revision)) errors.push(where + "/manifest.json: world " + m.world?.id + "@" + m.world?.revision + " but forma.config.json pins " + map.world.id + "@" + map.world.revision + fix)
    if (m.target && (m.target.project !== config.projectId || m.target.map !== map.id)) errors.push(where + "/manifest.json: exported for " + m.target.project + "/" + m.target.map + ", not " + config.projectId + "/" + map.id)
    if (!m.target) warnings.push(where + "/manifest.json has no target {project, map}")
    if (!m.hashes) errors.push(where + "/manifest.json has no hashes (export with Forma ≥ 1.1.0)" + fix)
    if (m.export && m.export.reproducible !== true) warnings.push(where + ": not a reproducible export")
    const listed = new Set(m.files ?? [])
    for (const f of listed) if (f !== "manifest.json" && !fs.existsSync(path.join(dir, f))) errors.push(where + "/" + f + " is listed in the manifest but missing" + fix)
    for (const [f, h] of Object.entries(m.hashes ?? {})) {
        const p = path.join(dir, f)
        if (fs.existsSync(p) && sha256(fs.readFileSync(p)) !== h) errors.push(where + "/" + f + " does not match manifest.hashes (modified after export?)" + fix)
    }
    const walkDir = (d) => fs.readdirSync(d, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? walkDir(path.join(d, e.name)) : [rel(dir, path.join(d, e.name))]))
    for (const f of walkDir(dir)) if (!listed.has(f)) errors.push(where + "/" + f + " is not part of the export (manual file in a Forma pack)" + fix)
    // Content checks
    let ids = new Set()
    if (fs.existsSync(path.join(dir, "props.glb"))) ids = propIds(fs.readFileSync(path.join(dir, "props.glb")))
    info.props = ids.size
    if (fs.existsSync(path.join(dir, "colliders.json"))) {
        const cs = JSON.parse(fs.readFileSync(path.join(dir, "colliders.json"), "utf8"))
        const list = Array.isArray(cs) ? cs : (cs.colliders ?? [])
        info.colliders = list.length
        if (m.colliders?.count !== undefined && m.colliders.count !== list.length) errors.push(where + "/colliders.json has " + list.length + " colliders, manifest says " + m.colliders.count)
        for (const c of list) {
            const nums = [...(c.center ?? c.c ?? []), ...(c.size ?? c.s ?? [])]
            if (!nums.every(Number.isFinite)) errors.push(where + "/colliders.json: collider " + (c.id ?? c.src) + " has invalid numbers")
            if (c.for && !ids.has(c.for)) errors.push(where + "/colliders.json: collider " + (c.id ?? c.src) + " refers to unknown prop " + c.for)
        }
    }
    let markers = []
    if (fs.existsSync(path.join(dir, "markers.json"))) {
        const mk = JSON.parse(fs.readFileSync(path.join(dir, "markers.json"), "utf8"))
        markers = Array.isArray(mk) ? mk : (mk.markers ?? [])
    }
    info.markers = markers.length
    for (const e of (config.runtimeExceptions ?? []).filter((x) => x.map === map.id)) {
        const [kind, id] = String(e.target).split(":")
        const ok = kind === "marker" ? markers.some((x) => x.id === id) : kind === "prop" ? [...ids].some((x) => x === id || x.startsWith(id + "-")) : false
        if (!ok) errors.push("runtime exception " + e.id + ": target " + e.target + " is not in the export of " + map.id + " → add it in Forma")
    }
    for (const d of m.dependencies?.assets ?? []) if (!d.revision) errors.push(where + "/manifest.json: asset " + d.id + " has no pinned revision → pin it in the Forma world")
    info.assets = (m.dependencies?.assets ?? []).length
    return { errors, warnings, info, manifest: m, dir }
}

// ---------- Forma checkout (optional) ----------
export function formaInfo(root, config) {
    const p = process.env[config.forma.env] || (config.forma.path ? path.resolve(root, config.forma.path) : "")
    if (!p || !fs.existsSync(path.join(p, "src/worlds/schema.ts"))) return { available: false, path: p || undefined }
    let version
    try {
        version = /^## (\d+\.\d+\.\d+)/m.exec(fs.readFileSync(path.join(p, "CHANGELOG.md"), "utf8"))?.[1]
    } catch {
        /* no changelog */
    }
    return { available: true, path: p, version }
}
export const versionAtLeast = (v, min) => {
    const a = String(v ?? "0").split(".").map(Number),
        b = String(min).split(".").map(Number)
    for (let i = 0; i < 3; i++) if ((a[i] ?? 0) !== (b[i] ?? 0)) return (a[i] ?? 0) > (b[i] ?? 0)
    return true
}
/** Integration: re-export the pinned world revision with Forma into a temp folder and compare every hash. */
export function reexportMatches(forma, config, map, manifest) {
    const worldsDir = process.env.FORMA_WORLDS || path.join(forma.path, config.forma.worlds ?? "worlds")
    const file = path.join(worldsDir, map.world.id + "." + map.world.revision + ".json")
    if (!fs.existsSync(file)) return { ok: false, message: "Forma has no world " + map.world.id + "@" + map.world.revision + " in " + worldsDir }
    const tmp = fs.mkdtempSync(path.join(process.env.TEMP || process.env.TMPDIR || "/tmp", "forma-reexport-"))
    try {
        const input = JSON.stringify({ id: map.world.id, revision: map.world.revision, out: tmp, reproducible: true, runtime: !!manifest.dependencies?.runtime?.length, ...(manifest.target ? { target: manifest.target } : {}) })
        execFileSync(process.execPath, [path.join(forma.path, "node_modules/tsx/dist/cli.mjs"), "cli.ts", "world_export", input], { cwd: forma.path, encoding: "utf8", stdio: ["ignore", "pipe", "pipe"], timeout: 300000 })
        const again = JSON.parse(fs.readFileSync(path.join(tmp, "manifest.json"), "utf8"))
        const diff = Object.keys({ ...again.hashes, ...manifest.hashes }).filter((f) => again.hashes?.[f] !== manifest.hashes?.[f])
        return diff.length ? { ok: false, message: "Re-export of " + map.world.id + "@" + map.world.revision + " differs in " + diff.join(", ") + " (stale or edited pack)" } : { ok: true, message: "Re-export is byte-identical (" + Object.keys(again.hashes).length + " files)" }
    } catch (e) {
        return { ok: false, message: "Forma re-export failed: " + String(e.stderr || e.message).slice(0, 400) }
    } finally {
        fs.rmSync(tmp, { recursive: true, force: true })
    }
}
