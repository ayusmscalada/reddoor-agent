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
  // Hard requirement: venue must exist and have an action
  if (!plan || !plan.venue) {
    console.warn('[validatePlan] Missing venue — hard fail.');
    return false;
  }

  const venue = plan.venue;
  if (!venue.action || venue.action.trim().length < 3) {
    console.warn('[validatePlan] Venue action empty or too short.');
    return false;
  }

  // Soft fields — warn but don't hard-fail on free model outputs
  if (!venue.story_reason || venue.story_reason.length < 3) {
    console.warn('[validatePlan] story_reason weak but accepting.');
  }
  if (!venue.target_effect || venue.target_effect.length < 3) {
    console.warn('[validatePlan] target_effect weak but accepting.');
  }

  return true;
}

