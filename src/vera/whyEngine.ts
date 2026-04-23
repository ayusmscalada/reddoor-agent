import { generateJSON } from '../utils/ai';
import { GapIntelligence } from './gapIntelligence';

export interface WhyLayer {
  host_motivations: string[];
  partner_motivations: string[];
  emotional_drivers: string[];
  tension_points: string[];
  desired_outcome: string;
  invisible_objective: string;
}

const SYSTEM_PROMPT = `You are Vera's WHY Engine.
Your task is to establish the underlying emotional motivations and invisible objectives for both partners.
DO NOT reference any specific mechanics, locations, or real-world actions.
Your output must define WHY actions should happen, establishing the emotional context that downstream agents will use to select mechanics.
Return the output strictly in the requested JSON structure.`;

export async function generateWhyLayer(coupleBrief: string, narratives: any, gapIntelligence: GapIntelligence): Promise<WhyLayer> {
  const prompt = `--- COUPLE BRIEF ---
${coupleBrief}

--- ASSIGNED NARRATIVES ---
${JSON.stringify(narratives)}

--- GAP INTELLIGENCE ---
${JSON.stringify(gapIntelligence)}

Generate the WHY Layer establishing the emotional drivers and invisible objectives.`;

  return generateJSON<WhyLayer>(prompt, SYSTEM_PROMPT);
}
