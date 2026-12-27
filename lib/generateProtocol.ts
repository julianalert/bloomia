import Anthropic from "@anthropic-ai/sdk";
import { IntakeData } from "@/types/intake";
import { ProtocolData } from "@/types/protocol";
import { buildProtocolPrompt } from "./buildProtocolPrompt";

const client = new Anthropic();

export async function generateProtocol(intakeData: IntakeData): Promise<ProtocolData> {
  const prompt = buildProtocolPrompt(intakeData);

  const response = await client.messages.create({
    model: "claude-sonnet-4-6",
    max_tokens: 8000,
    system:
      "You are a specialist menopause health writer. You always respond with valid JSON only. No markdown fences, no backticks, no preamble, no explanation. Raw JSON only.",
    messages: [{ role: "user", content: prompt }],
  });

  if (response.stop_reason === "max_tokens") {
    throw new Error("Protocol cut short: the model ran out of room before finishing");
  }

  const raw = response.content[0].type === "text" ? response.content[0].text : "";

  let protocol: ProtocolData;
  try {
    protocol = JSON.parse(raw) as ProtocolData;
  } catch {
    // Strip any accidental markdown fences before retrying parse
    const cleaned = raw.replace(/^```json\n?/, "").replace(/\n?```$/, "").trim();
    protocol = JSON.parse(cleaned) as ProtocolData;
  }

  const missing = missingParts(protocol);
  if (missing.length) throw new Error(`Protocol incomplete: no ${missing.join(", ")}`);
  return protocol;
}

/**
 * Every section is shown as the model wrote it (lib/renderProtocol.ts), and a section with
 * nothing in it is left off her page. So a plan that lacks one is not delivered: it counts as
 * a failed attempt, and the order is tried again.
 */
export function missingParts(protocol: ProtocolData): string[] {
  const filled = (v: unknown) => typeof v === "string" && v.trim().length > 0;
  const listed = (v: unknown) => Array.isArray(v) && v.length > 0;
  const p = (protocol ?? {}) as Partial<ProtocolData>;
  const checks: [string, boolean][] = [
    ["cover", Boolean(p.cover) && filled(p.cover?.stage) && listed(p.cover?.fingerprint_scores)],
    ["whats_happening", filled(p.whats_happening?.summary) && listed(p.whats_happening?.mechanisms)],
    ["nutrition", filled(p.nutrition?.key_insight) && listed(p.nutrition?.foods)],
    ["sleep", filled(p.sleep?.pattern_callout) && listed(p.sleep?.steps)],
    ["movement", filled(p.movement?.reframe_callout) && listed(p.movement?.recommendations)],
    ["daily_rhythm", listed(p.daily_rhythm?.schedule)],
    ["doctors_brief", listed(p.doctors_brief?.symptoms_to_discuss) && listed(p.doctors_brief?.tests_to_request)],
  ];
  return checks.filter(([, ok]) => !ok).map(([name]) => name);
}
