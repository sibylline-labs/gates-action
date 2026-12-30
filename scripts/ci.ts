/**
 * Unified CI pipeline: `bun scripts/ci.ts [--all | --only <gate,...> | --skip <gate,...> | --list | --help]`.
 *
 * Runs `build` first as a prerequisite, then light gates in parallel, then `hygiene` (which rebuilds and
 * checks `dist/gates.mjs` freshness) serially. Fails if any gate fails or leaves the working tree dirtier.
 */
import { spawnSync } from "node:child_process";
import { join } from "node:path";

type Env = Record<string, string | undefined>;

interface GateOutput {
  readonly exitCode: number;
  readonly text: string;
}

interface Context {
  readonly root: string;
  readonly env: Env;
}

async function run(ctx: Context, cmd: readonly string[], cwd = ctx.root): Promise<GateOutput> {
  try {
    const proc = Bun.spawn([...cmd], {
      cwd,
      env: { ...ctx.env, NO_COLOR: "1" },
      stdout: "pipe",
      stderr: "pipe",
    });
    const [stdout, stderr, exitCode] = await Promise.all([
      new Response(proc.stdout).text(),
      new Response(proc.stderr).text(),
      proc.exited,
    ]);
    return { exitCode, text: stdout + stderr };
  } catch (error) {
    return { exitCode: 127, text: `${cmd[0]}: not runnable (${error instanceof Error ? error.message : String(error)})\n` };
  }
}

async function runChain(ctx: Context, steps: ReadonlyArray<readonly string[]>): Promise<GateOutput> {
  let text = "";
  for (const cmd of steps) {
    const out = await run(ctx, cmd);
    text += out.text;
    if (out.exitCode !== 0) return { exitCode: out.exitCode, text };
  }
  return { exitCode: 0, text };
}

async function runShellcheck(ctx: Context): Promise<GateOutput> {
  const scripts = [...new Bun.Glob("scripts/*.sh").scanSync({ cwd: ctx.root })].sort();
  if (scripts.length === 0) return { exitCode: 1, text: "no scripts/*.sh found\n" };
  return run(ctx, ["shellcheck", "-S", "warning", ...scripts]);
}

async function runAstGrep(ctx: Context): Promise<GateOutput> {
  const scan = await run(ctx, ["ast-grep", "scan"]);
  const test = await run(ctx, ["ast-grep", "test", "--skip-snapshot-tests"]);
  const orphan = test.text.includes("Configuration not found!");
  return { exitCode: scan.exitCode || test.exitCode || (orphan ? 1 : 0), text: scan.text + test.text };
}

const GATES = {
  build: (ctx) => run(ctx, [process.execPath, "run", "build"]),
  shellcheck: (ctx) => runShellcheck(ctx),
  "ast-grep": (ctx) => runAstGrep(ctx),
  pragma: (ctx) => run(ctx, [process.execPath, "run", "lint:pragma"]),
  typecheck: (ctx) => run(ctx, [process.execPath, "run", "typecheck"]),
  "test-bun": (ctx) => run(ctx, [process.execPath, "run", "test:bun"]),
  "test-node": (ctx) => run(ctx, ["node", "--test", "tests/node-smoke.test.mjs"]),
  hygiene: (ctx) =>
    runChain(ctx, [
      [process.execPath, "run", "build:action"],
      ["git", "diff", "--exit-code", "dist/gates.mjs"],
      [process.execPath, "run", "lint:hygiene"],
    ]),
  scrub: (ctx) => run(ctx, [process.execPath, "run", "lint:scrub"]),
} satisfies Record<string, (ctx: Context) => Promise<GateOutput>>;

type CiGateName = keyof typeof GATES;
const ALL_CI_GATES = Object.keys(GATES) as readonly CiGateName[];
const PREREQ: readonly CiGateName[] = ["build"];
const SERIAL: readonly CiGateName[] = ["test-bun", "hygiene"];

type ParsedCiArgs =
  | { readonly ok: true; readonly kind: "run"; readonly gates: readonly CiGateName[] }
  | { readonly ok: true; readonly kind: "list" }
  | { readonly ok: true; readonly kind: "help" }
  | { readonly ok: false; readonly error: string };

const USAGE = "usage: bun scripts/ci.ts [--all | --only <gate,...> | --skip <gate,...> | --list | --help]";

function parseCiArgs(argv: readonly string[]): ParsedCiArgs {
  if (argv.length === 1 && (argv[0] === "--help" || argv[0] === "-h")) return { ok: true, kind: "help" };
  if (argv.length === 1 && argv[0] === "--list") return { ok: true, kind: "list" };
  if (argv.length === 0 || (argv.length === 1 && argv[0] === "--all")) {
    return { ok: true, kind: "run", gates: ALL_CI_GATES };
  }
  const [flag, value, ...rest] = argv.length === 1 ? (argv[0] ?? "").split(/=(.*)/s, 2) : argv;
  if ((flag !== "--only" && flag !== "--skip") || !value || rest.length > 0) return { ok: false, error: USAGE };
  const names = value.split(",").map((name) => name.trim());
  const unknown = names.filter((name) => !(ALL_CI_GATES as readonly string[]).includes(name));
  if (unknown.length > 0) {
    return {
      ok: false,
      error: `unknown gate ${unknown.map((name) => `'${name}'`).join(", ")} (expected: ${ALL_CI_GATES.join(", ")})`,
    };
  }
  const include = flag === "--only";
  const gates = ALL_CI_GATES.filter((gate) => names.includes(gate) === include);
  return gates.length > 0 ? { ok: true, kind: "run", gates } : { ok: false, error: "no gate left to run" };
}

const gitStatus = (root: string): string =>
  spawnSync("git", ["status", "--porcelain", "-uall"], { cwd: root, encoding: "utf8" }).stdout;

async function runPipeline(gates: readonly CiGateName[], ctx: Context): Promise<number> {
  const before = gitStatus(ctx.root);
  const started = performance.now();
  const failed: CiGateName[] = [];
  const seconds = (since: number): string => `${((performance.now() - since) / 1000).toFixed(2)}s`;
  const runGate = async (gate: CiGateName): Promise<void> => {
    const start = performance.now();
    const { exitCode, text } = await GATES[gate](ctx);
    if (exitCode !== 0) failed.push(gate);
    console.log(`\n━━━ ${gate} (${exitCode === 0 ? "pass" : `FAIL exit=${exitCode}`}, ${seconds(start)})\n${text.trimEnd()}`);
  };

  for (const gate of gates.filter((g) => PREREQ.includes(g))) await runGate(gate);
  const rest = gates.filter((g) => !PREREQ.includes(g));
  await Promise.all(rest.filter((g) => !SERIAL.includes(g)).map(runGate));
  for (const gate of rest.filter((g) => SERIAL.includes(g))) await runGate(gate);

  const after = gitStatus(ctx.root);
  const dirtied = after !== before;
  if (dirtied) console.log(`\nci: a gate changed the working tree:\n${after.trimEnd()}`);
  const notRun = ALL_CI_GATES.filter((gate) => !gates.includes(gate));
  if (notRun.length > 0) console.log(`\nci: not run: ${notRun.join(", ")}`);
  const ok = failed.length === 0 && !dirtied;
  console.log(
    `\nci: ${ok ? "PASSED" : "FAILED"} (${gates.length} gate(s) in ${seconds(started)}${failed.length > 0 ? `; failed: ${failed.join(", ")}` : ""})`,
  );
  return ok ? 0 : 1;
}

async function main(argv: readonly string[]): Promise<number> {
  const parsed = parseCiArgs(argv);
  if (!parsed.ok) {
    console.error(`ci: ${parsed.error}`);
    return 2;
  }
  if (parsed.kind === "help") {
    console.log(`${USAGE}\n\ngates: ${ALL_CI_GATES.join(", ")}`);
    return 0;
  }
  if (parsed.kind === "list") {
    for (const gate of ALL_CI_GATES) console.log(gate);
    return 0;
  }
  return runPipeline(parsed.gates, { root: join(import.meta.dir, ".."), env: process.env });
}

if (import.meta.main) process.exit(await main(process.argv.slice(2)));
