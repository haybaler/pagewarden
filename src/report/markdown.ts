import type { ScanReport } from "../types.js";

const LABEL = { high: "High", medium: "Medium", low: "Low", info: "Info" } as const;

export function toMarkdown(report: ScanReport): string {
  const { summary, findings, context } = report;
  const lines: string[] = [];
  lines.push(`# ${report.tool.name} report: ${report.finalUrl}`);
  lines.push("");
  lines.push(`Scanned ${report.scannedAt} with ${report.tool.name} ${report.tool.version}.`);
  if (context.summary) lines.push("", `**Site:** ${context.summary}`);
  lines.push("");
  lines.push(`**Findings:** ${summary.high} high, ${summary.medium} medium, ${summary.low} low, ${summary.info} info.`);
  lines.push("");
  lines.push("_This report says what the page did when it loaded. It is not legal advice._");

  if (findings.length === 0) {
    lines.push("", "No problems found by the checks that ran.");
  }
  for (const f of findings) {
    lines.push("", `## [${LABEL[f.severity]}] ${f.title}`, "", f.detail);
    if (f.evidence.length) {
      lines.push("", "**Evidence**", "");
      for (const e of f.evidence) lines.push(`- ${e.kind}: \`${e.value.replace(/`/g, "'")}\``);
    }
    if (f.fix) lines.push("", `**Fix:** ${f.fix}`);
    lines.push("", `<sub>Check: ${f.checkId}</sub>`);
  }
  if (report.skipped.length) {
    lines.push("", "## Checks not run", "");
    for (const s of report.skipped) lines.push(`- ${s.checkId}: ${s.reason}`);
  }
  return lines.join("\n") + "\n";
}
