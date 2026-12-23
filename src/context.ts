import { siteDomainOf } from "./domain.js";
import type { SiteContext, Snapshot } from "./types.js";

const EXA_CONTENTS_URL = "https://api.exa.ai/contents";

/**
 * Works out what kind of site this is from the page itself, then, when an Exa
 * API key is available, asks Exa for a one-sentence description of the business.
 * The scan never depends on Exa: any Exa failure is reported as a warning.
 */
export async function buildContext(
  snapshot: Snapshot,
  options: { exaApiKey?: string; onWarning?: (message: string) => void } = {},
): Promise<SiteContext> {
  const host = new URL(snapshot.finalUrl).hostname;
  const html = snapshot.html.toLowerCase();
  const text = snapshot.text.toLowerCase();

  const context: SiteContext = {
    host,
    siteDomain: siteDomainOf(host),
    signals: {
      hasForms: html.includes("<form"),
      collectsEmail: /type=["']?email/.test(html),
      hasPasswordField: /type=["']?password/.test(html),
      ecommerce: /\b(add to cart|add to bag|checkout|shopping cart)\b/.test(text),
      health: /\b(patient|patients|appointment|clinic|telehealth|diagnosis|prescription|therapy)\b/.test(text),
    },
    verifiedOwner: false,
  };

  if (options.exaApiKey) {
    try {
      context.summary = await describeWithExa(snapshot.finalUrl, options.exaApiKey);
    } catch (error) {
      options.onWarning?.(`Exa context skipped: ${(error as Error).message}`);
    }
  }
  return context;
}

async function describeWithExa(url: string, apiKey: string): Promise<string | undefined> {
  const response = await fetch(EXA_CONTENTS_URL, {
    method: "POST",
    headers: { "content-type": "application/json", "x-api-key": apiKey },
    body: JSON.stringify({
      urls: [url],
      text: { maxCharacters: 2000 },
      summary: { query: "In one sentence: what does this business do, and who are its customers?" },
    }),
    signal: AbortSignal.timeout(20000),
  });
  if (!response.ok) throw new Error(`Exa returned HTTP ${response.status}`);
  const body = (await response.json()) as { results?: { summary?: string }[] };
  return body.results?.[0]?.summary?.trim() || undefined;
}
