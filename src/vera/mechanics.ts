import { generateJSON } from '../utils/ai';
import { WhyLayer } from './whyEngine';

export interface SelectedMechanic {
  id: string;
  type: 'venue' | 'transit' | 'home' | 'overlay';
  action: string;
  story_reason: string; // mandatory WHY
  tension_driver: 'anticipation' | 'asymmetry' | 'delay' | 'attention' | 'choice';
  target_effect: string; // emotional or behavioral outcome
}

export interface RetellableMoment {
  type: 'artifact' | 'interrupt' | 'location_shift' | 'third_party' | 'reveal';
  setup: string;
  execution: string;
  reveal: string;
  expected_effect: string;
}

export interface ExperiencePlan {
  venue: SelectedMechanic;
  transit?: SelectedMechanic;
  home?: SelectedMechanic;
  retellableMoment: RetellableMoment;
}

const SYSTEM_PROMPT = `You are Vera's Mechanic Engine, an elite experience designer.
Select actionable mechanics that FULFILL the underlying WHY Layer goals for this specific couple.

HARD REQUIREMENTS:
1. Each mechanic MUST include the 'action', a 'story_reason' (the WHY), and a specific 'target_effect'.
2. Mechanics must tie to a 'tension_driver' (anticipation, asymmetry, delay, attention, or choice). 
3. You MUST engineer ONE 'retellableMoment' (the spike). This is the unforgettable, cinematic climax.

Ensure no repetition of past mechanics. Do not exceed the couple's intimacy band limits.
Return output strictly as a JSON object with 'venue', optional 'transit', optional 'home', and the mandatory 'retellableMoment' block.`;

export async function selectMechanics(
  bandLevel: number,
  pastAvoidList: string[],
  whyLayer: WhyLayer,
  retellableParams: any // Using any to avoid circular import if needed, or define locally.
): Promise<ExperiencePlan> {
  const prompt = `--- WHY LAYER ---
${JSON.stringify(whyLayer)}

--- RETELLABLE MOMENT DIRECTIVE (MANDATORY) ---
You MUST engineer a climax of type: "${retellableParams.chosen_type}".
Definition: ${retellableParams.template.description}
Tension Driver: ${retellableParams.template.driver}
Reason for selection: ${retellableParams.reason}

--- CONSTRAINTS ---
Max Band: ${bandLevel}
Avoid these mechanics: ${pastAvoidList.join(', ')}

Provide specific, customized mechanics that perfectly build up to that exact retellable moment.`;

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
  
  if (!plan.retellableMoment || !plan.retellableMoment.type) {
    console.warn('[validatePlan] Missing retellableMoment or type — hard fail.');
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

