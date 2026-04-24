import { generateJSON } from '../utils/ai';
import { Timeline, TimelineEvent } from './timingEngine';
import { RetellableSelection } from './retellableSelector';

// ─────────────────────────────────────────────────────────
// REDDoor Resilience Engine
// Makes experiences survive imperfect execution.
// Every critical event gets a fallback. Nothing collapses.
// ─────────────────────────────────────────────────────────

// ── Types ─────────────────────────────────────────────────

export interface FallbackEvent {
  event_id: string;
  event_type: string;
  primary_plan: string;
  fallback_1: string;   // Simpler, same emotional target
  fallback_2: string;   // Minimal, still meaningful
  minimum_viable_version: string; // Absolute floor — cannot be simplified further
}

export interface AdaptationTrigger {
  condition: string;    // e.g., "if_delay > 20min", "if_step_skipped"
  response: string;     // What to do instead
}

export interface GracefulDegradation {
  full_experience: string;    // Best case: all events executed
  reduced_experience: string; // One or two steps missed — still strong
  minimum_experience: string; // Multiple failures — still lands emotionally
}

export interface FallbackPlan {
  fallback_events: FallbackEvent[];
  adaptation_triggers: AdaptationTrigger[];
  degradation_tiers: GracefulDegradation;
  retellable_protection: {
    primary: string;
    backup: string;
    last_resort: string;
  };
}

export interface ResilienceValidation {
  resilience_score: number;         // 1–10
  failure_points: string[];         // Single points of failure found
  fallback_coverage: number;        // 0–1: ratio of critical events with fallbacks
  retellable_protected: boolean;    // Does the peak moment have a backup?
  passes: boolean;
}

// ── LLM Prompt ───────────────────────────────────────────

const RESILIENCE_SYSTEM_PROMPT = `You are REDDoor's Resilience Engine.

Your job: build a complete fallback plan for a real-world experience.

Real humans miss steps. Things go wrong. Plans fall apart.
Your job is to make sure the emotional outcome STILL HAPPENS.

─────────────────────────────────────────────────────────
FAILURE SCENARIOS TO ANTICIPATE:
─────────────────────────────────────────────────────────
1. Host is late (arriving 20+ minutes after expected)
2. Reservation or third-party arrangement fails
3. A prop, item, or artifact was not obtained in time
4. Host skipped part of prep entirely
5. Partner arrives early before the stage is set
6. Third party (bartender, waiter, friend) doesn't cooperate
7. Partner's mood is not what was expected
8. A trigger event was missed or ignored

─────────────────────────────────────────────────────────
PER-EVENT FALLBACK STRUCTURE:
─────────────────────────────────────────────────────────
For EVERY critical event (setup, trigger_event, retellable_moment), generate:
- primary_plan: the original instruction
- fallback_1: simpler version that hits the same emotional target
- fallback_2: even simpler — no dependencies, no logistics
- minimum_viable_version: the absolute emotional floor — one action, one moment

─────────────────────────────────────────────────────────
RETELLABLE MOMENT PROTECTION (CRITICAL):
─────────────────────────────────────────────────────────
The peak moment is sacred. It must have 3 layers:
- primary: the designed execution
- backup: alternate execution if primary mechanic fails
- last_resort: a direct, no-props human action that still creates an emotional spike

Examples:
- Waiter envelope fails → host slips the item under her plate personally, says nothing
- Location switch fails → timing twist at current location — unexpected entrance or departure
- Artifact not delivered → host reads the planned words aloud in silence instead

─────────────────────────────────────────────────────────
ADAPTATION TRIGGERS:
─────────────────────────────────────────────────────────
Generate concrete if/then triggers for the host:
- "If you are delayed more than 20 minutes → [specific action]"
- "If she arrives before you're ready → [specific instruction]"
- "If the reservation is cancelled → [redirect]"
- "If she asks what's happening → [exact script — no improv]"
- "If a planned step is missed → [jump instruction]"

RULES:
- Every trigger must have a SINGLE, UNAMBIGUOUS response
- No trigger should say "improvise" or "adapt as needed"
- Instructions must be executable without thinking

─────────────────────────────────────────────────────────
GRACEFUL DEGRADATION TIERS:
─────────────────────────────────────────────────────────
Define three tiers:
- full_experience: everything works, peak executed as planned
- reduced_experience: 1-2 steps missed, retellable moment still lands
- minimum_experience: multiple failures, but one core moment still creates emotional impact

The minimum experience must ALWAYS be achievable with zero prep.

─────────────────────────────────────────────────────────
INSTRUCTION SIMPLIFICATION RULES:
─────────────────────────────────────────────────────────
Every fallback instruction must be:
- Executable in under 60 seconds
- Requiring no external dependencies
- Clear enough to act on in a stressed or distracted state
- A single action, not a sequence

Return strictly as JSON with this structure:
{
  "fallback_events": [
    {
      "event_id": "...",
      "event_type": "...",
      "primary_plan": "...",
      "fallback_1": "...",
      "fallback_2": "...",
      "minimum_viable_version": "..."
    }
  ],
  "adaptation_triggers": [
    { "condition": "...", "response": "..." }
  ],
  "degradation_tiers": {
    "full_experience": "...",
    "reduced_experience": "...",
    "minimum_experience": "..."
  },
  "retellable_protection": {
    "primary": "...",
    "backup": "...",
    "last_resort": "..."
  }
}`;

// ── Main Generator ────────────────────────────────────────

export async function generateFallbacks(
  timeline: Timeline,
  mechanics: any,
  retellableSelection: RetellableSelection
): Promise<FallbackPlan> {
  // Extract only critical events to minimize token usage
  const criticalEvents = [
    ...timeline.phases.live.filter(e =>
      ['setup', 'trigger_event', 'retellable_moment'].includes(e.type)
    ),
    ...timeline.phases.prep.slice(0, 3), // Top 3 prep items only
  ];

  const prompt = `--- CRITICAL EVENTS REQUIRING FALLBACKS ---
${JSON.stringify(criticalEvents, null, 2)}

--- RETELLABLE MOMENT (MUST PROTECT) ---
Type: ${retellableSelection.chosen_type}
Description: ${retellableSelection.template.description}
Tension Driver: ${retellableSelection.template.driver}
Why selected: ${retellableSelection.reason}

--- FULL MECHANICS PLAN ---
${JSON.stringify(mechanics, null, 2)}

Generate a complete resilience plan. Protect the retellable moment at all costs.
Every fallback must be simpler, faster, and dependency-free compared to the primary.`;

  return generateJSON<FallbackPlan>(prompt, RESILIENCE_SYSTEM_PROMPT);
}

// ── Deterministic Resilience Validator ───────────────────
// Checks without LLM whether the fallback plan has adequate coverage.

export function validateResilience(
  fallbackPlan: FallbackPlan,
  timeline: Timeline
): ResilienceValidation {
  const issues: string[] = [];

  // 1. Check retellable moment is protected
  const retellableProtected = !!(
    fallbackPlan.retellable_protection.primary &&
    fallbackPlan.retellable_protection.backup &&
    fallbackPlan.retellable_protection.last_resort
  );
  if (!retellableProtected) {
    issues.push('Retellable moment has incomplete protection — missing backup or last_resort');
  }

  // 2. Check fallback coverage
  const criticalEventCount = timeline.phases.live.filter(e =>
    ['setup', 'trigger_event', 'retellable_moment'].includes(e.type)
  ).length + timeline.phases.prep.length;

  const coveredCount = fallbackPlan.fallback_events.filter(e =>
    e.minimum_viable_version && e.minimum_viable_version.length > 5
  ).length;

  const fallback_coverage = criticalEventCount > 0
    ? coveredCount / criticalEventCount
    : 0;

  if (fallback_coverage < 0.5) {
    issues.push(`Fallback coverage too low: ${(fallback_coverage * 100).toFixed(0)}% of critical events covered`);
  }

  // 3. Check adaptation triggers exist
  if (!fallbackPlan.adaptation_triggers || fallbackPlan.adaptation_triggers.length < 3) {
    issues.push('Fewer than 3 adaptation triggers — real-world scenarios insufficiently covered');
  }

  // 4. Check degradation tiers are all populated
  const { full_experience, reduced_experience, minimum_experience } = fallbackPlan.degradation_tiers || {};
  if (!full_experience || !reduced_experience || !minimum_experience) {
    issues.push('Degradation tiers incomplete — minimum_experience must always be defined');
  }

  // 5. Check for single points of failure (events with no fallback)
  const singlePointsOfFailure: string[] = [];
  const criticalLiveEvents = timeline.phases.live.filter(e =>
    ['setup', 'trigger_event', 'retellable_moment'].includes(e.type)
  );
  for (const event of criticalLiveEvents) {
    const hasFallback = fallbackPlan.fallback_events.some(f => f.event_id === event.id);
    if (!hasFallback) {
      singlePointsOfFailure.push(`Event "${event.id}" (${event.type}) has no fallback`);
    }
  }
  issues.push(...singlePointsOfFailure);

  // Calculate resilience score
  const resilience_score = Math.max(1, Math.min(10, Math.round(
    10 -
    (issues.length * 1.5) +
    (retellableProtected ? 2 : 0) +
    (fallback_coverage * 2)
  )));

  return {
    resilience_score,
    failure_points: issues,
    fallback_coverage: parseFloat(fallback_coverage.toFixed(2)),
    retellable_protected: retellableProtected,
    passes: issues.length === 0,
  };
}
