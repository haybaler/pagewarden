import { mkdir, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { chromium } from "playwright";
import type { CookieRecord, LinkRecord, RequestRecord, Snapshot } from "./types.js";
import { VERSION } from "./version.js";

export interface RenderOptions {
  /** Folder to write screenshot.png and page.html into. */
  outDir?: string;
  /** Extra time to let late scripts fire after the load event, in ms. */
  settleMs?: number;
  timeoutMs?: number;
  /**
   * Abort every request that isn't to the page's own origin. Requests are still
   * recorded. Used by tests so they never touch the network.
   */
  blockExternal?: boolean;
}

/**
 * Loads one page the way a first-time visitor would: a fresh browser profile,
 * no clicks, no scrolling, no consent given. Records what the page does on its own.
 */
export async function render(url: URL, options: RenderOptions = {}): Promise<Snapshot> {
  const { outDir, settleMs = 3000, timeoutMs = 30000, blockExternal = false } = options;
  const browser = await chromium.launch().catch((error: Error) => {
    if (/Executable doesn't exist|browserType\.launch/.test(error.message)) {
      throw new Error("Chromium isn't installed for Playwright. Run: npx playwright install chromium");
    }
    throw error;
  });
  try {
    const context = await browser.newContext({
      viewport: { width: 1366, height: 900 },
      userAgent: `Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0 Safari/537.36 pagewarden/${VERSION}`,
    });
    const page = await context.newPage();
    const started = Date.now();
    const requests: RequestRecord[] = [];
    const byRequest = new Map<object, RequestRecord>();

    page.on("request", (req) => {
      const record: RequestRecord = {
        url: req.url(),
        method: req.method(),
        resourceType: req.resourceType(),
        startedAtMs: Date.now() - started,
      };
      byRequest.set(req, record);
      requests.push(record);
    });
    page.on("response", (res) => {
      const record = byRequest.get(res.request());
      if (record) record.status = res.status();
    });
    page.on("requestfailed", (req) => {
      const record = byRequest.get(req);
      if (record) record.failed = true;
    });

    if (blockExternal) {
      await context.route("**/*", (route) => {
        const target = new URL(route.request().url());
        return target.origin === url.origin ? route.continue() : route.abort();
      });
    }

    const response = await page.goto(url.toString(), { waitUntil: "load", timeout: timeoutMs });
    await page.waitForLoadState("networkidle", { timeout: settleMs + 5000 }).catch(() => undefined);
    await page.waitForTimeout(settleMs);

    const headers: Record<string, string> = {};
    for (const [k, v] of Object.entries(response?.headers() ?? {})) headers[k.toLowerCase()] = v;

    const links: LinkRecord[] = await page.$$eval("a[href]", (anchors) =>
      anchors.map((a) => {
        const el = a as HTMLAnchorElement;
        const rect = el.getBoundingClientRect();
        const style = window.getComputedStyle(el);
        return {
          text: (el.innerText || el.getAttribute("aria-label") || "").trim().slice(0, 200),
          href: el.href,
          visible: rect.width > 0 && rect.height > 0 && style.visibility !== "hidden" && style.display !== "none",
        };
      }),
    );

    const cookies: CookieRecord[] = (await context.cookies()).map((c) => ({
      name: c.name,
      domain: c.domain,
      path: c.path,
      expires: c.expires,
      httpOnly: c.httpOnly,
      secure: c.secure,
      sameSite: c.sameSite,
    }));

    const html = await page.content();
    const text = (await page.evaluate(() => document.body?.innerText ?? "")).replace(/\s+/g, " ").trim();

    let screenshotPath: string | undefined;
    let htmlPath: string | undefined;
    if (outDir) {
      await mkdir(outDir, { recursive: true });
      screenshotPath = join(outDir, "screenshot.png");
      htmlPath = join(outDir, "page.html");
      await page.screenshot({ path: screenshotPath, fullPage: true });
      await writeFile(htmlPath, html, "utf8");
    }

    return {
      requestedUrl: url.toString(),
      finalUrl: page.url(),
      status: response?.status(),
      title: await page.title(),
      html,
      text,
      requests,
      cookies,
      links,
      headers,
      screenshotPath,
      htmlPath,
      capturedAt: new Date().toISOString(),
    };
  } finally {
    await browser.close();
  }
}
