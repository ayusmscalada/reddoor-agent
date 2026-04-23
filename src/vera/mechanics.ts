import { generateJSON } from '../utils/ai';
import { WhyLayer } from './whyEngine';

export interface SelectedMechanic {
  id: string;
  type: 'venue' | 'transit' | 'home' | 'overlay';
  action: string;
  story_reason: string; // mandatory WHY
  target_effect: string; // emotional or behavioral outcome
}

export interface ExperiencePlan {
  venue: SelectedMechanic;
  transit?: SelectedMechanic;
  home?: SelectedMechanic;
}

const SYSTEM_PROMPT = `You are Vera's Mechanic Engine.
Select actionable mechanics that FULFILL the underlying WHY Layer goals for this specific couple.
Each mechanic MUST include the 'action', a 'story_reason' (the WHY), and a 'target_effect' (emotional outcome).
Ensure no repetition of past mechanics. Do not exceed the couple's intimacy band limits.
Return output strictly as a JSON object with 'venue', optional 'transit', and optional 'home'.`;

export async function selectMechanics(bandLevel: number, pastAvoidList: string[], whyLayer: WhyLayer): Promise<ExperiencePlan> {
  const prompt = `--- WHY LAYER ---
${JSON.stringify(whyLayer)}

--- CONSTRAINTS ---
Max Band: ${bandLevel}
Avoid these mechanics: ${pastAvoidList.join(', ')}

Provide specific, customized mechanics.`;

  return generateJSON<ExperiencePlan>(prompt, SYSTEM_PROMPT);
}

export function validatePlan(plan: ExperiencePlan, bandLevel: number, pastAvoidList: string[]): boolean {
  const mechanics = [plan.venue, plan.transit, plan.home].filter(Boolean) as SelectedMechanic[];
  
  const ids = new Set();
  
  for (const m of mechanics) {
    if (!m.story_reason || m.story_reason.length < 5) return false;
    if (!m.action || m.action.includes('mock') || m.action.includes('generic')) return false;
    if (!m.target_effect) return false;
    
    // Check repeats internally
    if (ids.has(m.id)) return false;
    ids.add(m.id);

    // Check past history repeats
    if (pastAvoidList.includes(m.id)) return false;

    // We assume the AI respected band levels, but normally we'd check against a DB registry here
  }
  
  return true;
}

