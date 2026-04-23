import { generateJSON } from '../utils/ai';

export interface GapIntelligence {
  emotional_gap: string;
  physical_gap: string;
  desire_mismatch: string;
  initiation_pattern: string;
  risk_zone: string;
  opportunity_zone: string;
  hidden_tension: string;
  who_needs_to_move: 'host' | 'partner';
}

const SYSTEM_PROMPT = `You are Vera's Gap Intelligence Engine.
Your task is to analyze the Host and Partner inputs, focusing EXCLUSIVELY on their differences and mismatches.
Do not highlight similarities. Identify where one partner wants something the other is not providing.
Return the output strictly in the requested JSON structure.`;

export async function computeGapIntelligence(hostData: any, partnerData: any): Promise<GapIntelligence> {
  const prompt = `--- HOST DATA ---
${JSON.stringify(hostData)}

--- PARTNER DATA ---
${JSON.stringify(partnerData)}

Analyze the gap between these two partners.`;

  return generateJSON<GapIntelligence>(prompt, SYSTEM_PROMPT);
}
