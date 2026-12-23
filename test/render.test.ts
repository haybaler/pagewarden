import assert from "node:assert/strict";
import { existsSync } from "node:fs";
import { readFile } from "node:fs/promises";
import { createServer } from "node:http";
import { join } from "node:path";
import { test } from "node:test";
import { chromium } from "playwright";
import { buildContext } from "../src/context.js";
import { runChecks } from "../src/engine.js";
import { render } from "../src/render.js";

const fixtures = join(import.meta.dirname, "fixtures");
const browserInstalled = existsSync(chromium.executablePath());

test("end to end: renders a local page and finds its trackers", { skip: !browserInstalled && "Chromium not installed (npx playwright install chromium)" }, async () => {
  const server = createServer(async (req, res) => {
    const file = req.url === "/clean" ? "clean.html" : "tracked.html";
    res.setHeader("content-type", "text/html");
    res.end(await readFile(join(fixtures, file)));
  });
  await new Promise<void>((r) => server.listen(0, "127.0.0.1", r));
  const { port } = server.address() as { port: number };

  try {
    const tracked = await render(new URL(`http://127.0.0.1:${port}/`), { blockExternal: true, settleMs: 300 });
    const report = await runChecks(tracked, await buildContext(tracked));
    const titles = report.findings.map((f) => f.title).join("\n");
    assert.match(titles, /Meta Pixel/);
    assert.match(titles, /Google Analytics/);
    assert.match(titles, /No privacy policy link/);
    assert.ok(report.context.signals.health);

    const clean = await render(new URL(`http://127.0.0.1:${port}/clean`), { blockExternal: true, settleMs: 300 });
    const cleanReport = await runChecks(clean, await buildContext(clean));
    assert.equal(cleanReport.findings.length, 0);
  } finally {
    server.close();
  }
});
