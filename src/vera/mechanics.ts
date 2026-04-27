import { generateJSON } from '../utils/ai';
import { RetellableSelection, RetellableTemplateType } from './retellableSelector';
import { StoryFrameSelection } from './storyFrameEngine';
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
  type: RetellableTemplateType;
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
The Story Frame is the reality container. Mechanics must obey its permission model, roles, escalation logic, and forbidden elements.

HARD REQUIREMENTS:
1. Each mechanic MUST include the 'action', a 'story_reason' (the WHY), and a specific 'target_effect'.
2. Mechanics must tie to a 'tension_driver' (anticipation, asymmetry, delay, attention, or choice). 
3. You MUST engineer ONE 'retellableMoment' (the spike). This is the unforgettable, cinematic climax.

Ensure no repetition of past mechanics. Do not exceed the couple's intimacy band limits.
Return output strictly as a JSON object with 'venue', optional 'transit', optional 'home', and the mandatory 'retellableMoment' block.`;

function normalizeMechanic(candidate: unknown, type: SelectedMechanic['type']): SelectedMechanic | undefined {
  const source = Array.isArray(candidate)
    ? candidate.find(item => item && typeof item === 'object')
    : candidate;

  if (!source || typeof source !== 'object') {
    return undefined;
  }

  const record = source as Record<string, unknown>;
  const action = typeof record.action === 'string'
    ? record.action
    : typeof record.execution === 'string'
      ? record.execution
      : typeof record.step === 'string'
        ? record.step
        : '';

  const storyReason = typeof record.story_reason === 'string'
    ? record.story_reason
    : typeof record.storyReason === 'string'
      ? record.storyReason
      : typeof record.why === 'string'
        ? record.why
        : '';

  const targetEffect = typeof record.target_effect === 'string'
    ? record.target_effect
    : typeof record.targetEffect === 'string'
      ? record.targetEffect
      : typeof record.expected_effect === 'string'
        ? record.expected_effect
        : '';

  const tensionDriver = typeof record.tension_driver === 'string'
    ? record.tension_driver
    : typeof record.tensionDriver === 'string'
      ? record.tensionDriver
      : 'anticipation';

  return {
    id: typeof record.id === 'string' ? record.id : `${type}_mechanic`,
    type,
    action,
    story_reason: storyReason,
    tension_driver: tensionDriver as SelectedMechanic['tension_driver'],
    target_effect: targetEffect
  };
}

function normalizeRetellableMoment(
  plan: Record<string, unknown>,
  retellableParams: RetellableSelection,
  venue: SelectedMechanic | undefined
): RetellableMoment {
  const candidate = plan.retellableMoment ?? plan.retellable_moment ?? plan.retellable ?? plan.climax ?? plan.peak;
  const source = Array.isArray(candidate)
    ? candidate.find(item => item && typeof item === 'object')
    : candidate;

  if (source && typeof source === 'object') {
    const record = source as Record<string, unknown>;
    return {
      type: typeof record.type === 'string' ? (record.type as RetellableTemplateType) : retellableParams.chosen_type,
      setup: typeof record.setup === 'string'
        ? record.setup
        : typeof record.lead_in === 'string'
          ? record.lead_in
          : venue?.action || `Stage the ${retellableParams.chosen_type} payoff with a controlled setup.`,
      execution: typeof record.execution === 'string'
        ? record.execution
        : typeof record.action === 'string'
          ? record.action
          : `Execute a ${retellableParams.chosen_type} peak that obeys the ${retellableParams.template.driver} driver.`,
      reveal: typeof record.reveal === 'string'
        ? record.reveal
        : typeof record.payoff === 'string'
          ? record.payoff
          : 'The partner realizes the delay and pressure were intentional, not accidental.',
      expected_effect: typeof record.expected_effect === 'string'
        ? record.expected_effect
        : typeof record.target_effect === 'string'
          ? record.target_effect
          : 'The peak lands as emotionally certain and physically charged at the same time.'
    };
  }

  return {
    type: retellableParams.chosen_type,
    setup: venue?.action || `Stage the ${retellableParams.chosen_type} payoff with a controlled setup.`,
    execution: `Execute a ${retellableParams.chosen_type} peak that obeys the ${retellableParams.template.driver} driver.`,
    reveal: 'The partner understands the frame was steering them toward one decisive moment.',
    expected_effect: 'Anticipation resolves into certainty without breaking the frame.'
  };
}

function normalizeExperiencePlan(rawPlan: ExperiencePlan, retellableParams: RetellableSelection): ExperiencePlan {
  const plan = rawPlan as unknown as Record<string, unknown>;
  const venue = normalizeMechanic(plan.venue ?? plan.venue_mechanics ?? plan.setup, 'venue');
  const transit = normalizeMechanic(plan.transit ?? plan.transition, 'transit');
  const home = normalizeMechanic(plan.home ?? plan.aftercare, 'home');

  return {
    venue: venue ?? {
      id: 'venue_mechanic',
      type: 'venue',
      action: '',
      story_reason: '',
      tension_driver: 'anticipation',
      target_effect: ''
    },
    ...(transit ? { transit } : {}),
    ...(home ? { home } : {}),
    retellableMoment: normalizeRetellableMoment(plan, retellableParams, venue)
  };
}

export async function selectMechanics(
  bandLevel: number,
  pastAvoidList: string[],
  whyLayer: WhyLayer,
  retellableParams: RetellableSelection,
  storyFrame: StoryFrameSelection
): Promise<ExperiencePlan> {
  const prompt = `--- WHY LAYER ---
${JSON.stringify(whyLayer)}

--- STORY FRAME (NON-NEGOTIABLE) ---
Frame: ${storyFrame.frame_name}
Frame Type: ${storyFrame.frame_type}
Psychological Function: ${storyFrame.psychological_function}
Permission Model: ${storyFrame.permission_model}
Host Role: ${storyFrame.host_role}
Partner Role: ${storyFrame.partner_role}
Opening Hook: ${storyFrame.opening_hook}
Story Rules: ${JSON.stringify(storyFrame.story_rules)}
Escalation Logic: ${JSON.stringify(storyFrame.escalation_logic)}
Forbidden Elements: ${JSON.stringify(storyFrame.forbidden_elements)}

--- RETELLABLE MOMENT DIRECTIVE (MANDATORY) ---
You MUST engineer a climax of type: "${retellableParams.chosen_type}".
Definition: ${retellableParams.template.description}
Tension Driver: ${retellableParams.template.driver}
Reason for selection: ${retellableParams.reason}

--- CONSTRAINTS ---
Max Band: ${bandLevel}
Avoid these mechanics: ${pastAvoidList.join(', ')}

Provide specific, customized mechanics that perfectly build up to that exact retellable moment while staying inside the story frame.`;

  const rawPlan = await generateJSON<ExperiencePlan>(prompt, SYSTEM_PROMPT);
  return normalizeExperiencePlan(rawPlan, retellableParams);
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
    console.warn('[validatePlan] Invalid venue payload:', JSON.stringify(venue));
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

