#!/usr/bin/env node
import { mkdir, writeFile } from "node:fs/promises";
import { join, resolve } from "node:path";
import { parseArgs } from "node:util";
import { buildContext } from "./context.js";
import { runChecks } from "./engine.js";
import { render } from "./render.js";
import { toMarkdown } from "./report/markdown.js";
import type { Severity } from "./types.js";
import { assertPublicHttpUrl } from "./url-guard.js";
import { NAME, VERSION } from "./version.js";

const HELP = `${NAME} ${VERSION}

Usage:
  ${NAME} scan <url> [options]

Options:
  --out <dir>         Where to write report.json, report.md, screenshot.png and page.html
                      (default: ./${NAME}-report)
  --fail-on <level>   Exit with code 1 if any finding is at this severity or higher
                      (high, medium, low)
  --no-exa            Don't call Exa even if EXA_API_KEY is set
  --allow-local       Allow localhost and private-network URLs (for testing your own dev server)
  -h, --help          Show this help
  -v, --version       Show the version

Environment:
  EXA_API_KEY         Optional. Adds a short description of the site to the report.
`;

const RANK: Severity[] = ["info", "low", "medium", "high"];

async function main(argv: string[]): Promise<number> {
  const { values, positionals } = parseArgs({
    args: argv,
    allowPositionals: true,
    options: {
      out: { type: "string" },
      "fail-on": { type: "string" },
      "no-exa": { type: "boolean", default: false },
      "allow-local": { type: "boolean", default: false },
      help: { type: "boolean", short: "h", default: false },
      version: { type: "boolean", short: "v", default: false },
    },
  });

  if (values.version) {
    console.log(VERSION);
    return 0;
  }
  const [command, target] = positionals;
  if (values.help || command !== "scan" || !target) {
    console.log(HELP);
    return values.help ? 0 : 2;
  }

  const failOn = values["fail-on"] as Severity | undefined;
  if (failOn && !RANK.includes(failOn)) {
    console.error(`--fail-on must be one of high, medium, low`);
    return 2;
  }

  const url = await assertPublicHttpUrl(target, values["allow-local"]);
  const outDir = resolve(values.out ?? `${NAME}-report`);
  await mkdir(outDir, { recursive: true });

  console.error(`Rendering ${url} ...`);
  const snapshot = await render(url, { outDir });
  const context = await buildContext(snapshot, {
    exaApiKey: values["no-exa"] ? undefined : process.env.EXA_API_KEY,
    onWarning: (m) => console.error(`warning: ${m}`),
  });
  const report = await runChecks(snapshot, context);

  await writeFile(join(outDir, "report.json"), JSON.stringify(report, null, 2), "utf8");
  await writeFile(join(outDir, "report.md"), toMarkdown(report), "utf8");

  const s = report.summary;
  console.log(`${report.findings.length} findings (${s.high} high, ${s.medium} medium, ${s.low} low) for ${report.finalUrl}`);
  for (const f of report.findings) console.log(`  [${f.severity}] ${f.title}`);
  console.log(`Report written to ${outDir}`);

  if (failOn) {
    const threshold = RANK.indexOf(failOn);
    if (report.findings.some((f) => RANK.indexOf(f.severity) >= threshold)) return 1;
  }
  return 0;
}

main(process.argv.slice(2)).then(
  (code) => process.exit(code),
  (error) => {
    console.error(`error: ${(error as Error).message}`);
    process.exit(2);
  },
);
