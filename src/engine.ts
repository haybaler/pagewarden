import { CHECKS } from "./checks/index.js";
import type { Check, Finding, ScanReport, Severity, SiteContext, Snapshot } from "./types.js";
import { NAME, VERSION } from "./version.js";

/**
 * Runs every check against one snapshot. Active checks are skipped unless the
 * user has verified they own the domain; v0.1 ships no active checks, but the
 * rule lives here so no future module can bypass it.
 */
export async function runChecks(snapshot: Snapshot, context: SiteContext, checks: Check[] = CHECKS): Promise<ScanReport> {
  const findings: Finding[] = [];
  const skipped: ScanReport["skipped"] = [];

  for (const check of checks) {
    if (check.mode === "active" && !context.verifiedOwner) {
      skipped.push({ checkId: check.id, reason: "Active check: needs verified ownership of the domain." });
      continue;
    }
    try {
      findings.push(...(await check.run(snapshot, context)));
    } catch (error) {
      skipped.push({ checkId: check.id, reason: `Check failed: ${(error as Error).message}` });
    }
  }

  const summary: Record<Severity, number> = { high: 0, medium: 0, low: 0, info: 0 };
  for (const f of findings) summary[f.severity]++;

  return {
    tool: { name: NAME, version: VERSION },
    scannedAt: snapshot.capturedAt,
    url: snapshot.requestedUrl,
    finalUrl: snapshot.finalUrl,
    context,
    summary,
    findings,
    skipped,
    artifacts: { screenshot: snapshot.screenshotPath, html: snapshot.htmlPath },
  };
}
