import { generateJSON } from '../utils/ai';
import { RetellableSelection } from './retellableSelector';
import { StoryFrameSelection } from './storyFrameEngine';

// ─────────────────────────────────────────────────────────
// REDDoor Timing Engine
// Transforms a single-moment experience into a timed,
// unfolding orchestration across hours or days.
// ─────────────────────────────────────────────────────────

// ── Type Definitions ──────────────────────────────────────

export type TimelineType = 'same_day' | 'multi_day';
export type EventType =
  | 'anticipation_signal'   // Pre-phase: low-info, high-tension signals
  | 'prep_instruction'      // Prep: real logistics broken into t-24h / t-6h / t-1h
  | 'setup'                 // Live: host sets the stage
  | 'silence_window'        // Live: mandatory dead air — no messages
  | 'trigger_event'         // Live: action or signal that advances the arc
  | 'retellable_moment'     // Live: the SPIKE — the peak of the whole experience
  | 'post_peak_silence'     // Live: hold the tension after the climax
  | 'morning_after';        // Post-phase: final instruction or deliberate nothing

export type DeliveryChannel = 'app' | 'real_world' | 'third_party';
export type TriggerType = 'time' | 'action' | 'location';

export interface TimelineEvent {
  id: string;
  type: EventType;
  timing: string;           // e.g., "t-24h", "t-1h", "20:30", "after arrival"
  channel: DeliveryChannel;
  trigger: TriggerType;
  content: string;          // The actual instruction or message text
  duration?: string;        // For silence_windows only — e.g., "25 min"
  tension_level: number;    // 1-10, must be ascending toward retellable_moment
  visible_to: 'host' | 'partner' | 'both';
}

export interface Timeline {
  timeline_type: TimelineType;
  phases: {
    pre: TimelineEvent[];    // Anticipation building — before prep starts
    prep: TimelineEvent[];   // Logistics window — t-24h to t-1h
    live: TimelineEvent[];   // The experience itself — must include silence + peak
    post: TimelineEvent[];   // Morning after — minimal, deliberate
  };
}

export interface AnticipationCurve {
  anticipation_score: number;   // 1–10: overall build quality
  silence_ratio: number;        // 0–1: fraction of live phase that is silence
  peak_position: number;        // 0–1: where retellable_moment falls in live (ideal: 0.65–0.85)
  pacing_quality: 'flat' | 'rushed' | 'too_early_peak' | 'strong';
  issues: string[];
  passes: boolean;
}

// ── Timing Engine Prompt ──────────────────────────────────

const TIMING_SYSTEM_PROMPT = `You are REDDoor's Timing Engine — an elite experience orchestrator.
Your single job: transform a mechanic plan into a timed UNFOLDING experience.
The Story Frame is law. Timing must protect its permission model, asymmetry, and escalation cadence.

The experience must NEVER feel like a dump of instructions.
It must feel like it was assembled over time by someone who knows exactly what they are doing.

TIMELINE TYPE SELECTION:
- same_day: Band 1–5, first-time, simpler mechanics
- multi_day: Band 6+, long-term couples, complex mechanics, higher retellable moment types

─────────────────────────────────────────────────────────
PRE-PHASE RULES (Anticipation Seeds):
─────────────────────────────────────────────────────────
Generate 1–3 anticipation_signal events. These are sent to the HOST to deliver to the PARTNER.
Rules:
- No full plan reveal. No logistics. Only a hint.
- Each signal creates a tension spike then goes silent.
- Examples: "You're going to need to be ready by 6." / "Don't make plans after dinner."
- Last pre-signal lands 3–6 hours before the experience starts.

─────────────────────────────────────────────────────────
PREP-PHASE RULES (Host Logistics — Tiered):
─────────────────────────────────────────────────────────
Generate 3–5 prep_instruction events. For host only.
Break across:
- t-24h: Source/stage advance items
- t-6h: Space / environment setup
- t-1h: Final self-prep and staging check

Each task must:
- Feel intentional, not administrative
- Have a story reason (1 line)
- Build forward pressure toward the live phase

─────────────────────────────────────────────────────────
LIVE-PHASE RULES (The Experience):
─────────────────────────────────────────────────────────
Generate 5–8 events. STRICT ORDERING REQUIRED:

1. setup (host only) — 1 event
2. silence_window (both — no messages) — 20–40 mins, MANDATORY
3. trigger_event (host initiates something) — 1 event
4. [ optional silence_window — 10–15 mins ]
5. trigger_event (partner responds or encounters something) — 1 event
6. silence_window (20–40 mins) — MANDATORY before peak
7. retellable_moment (host executes the spike) — 1 event, THIS IS THE PEAK
8. post_peak_silence (both — absolute silence) — 15–30 mins mandatory

CRITICAL RULES:
- silence_window events must have a duration set
- No two instruction-type events can be adjacent (must be separated by silence)
- retellable_moment tension_level must be the highest (9–10)
- No instruction after retellable_moment except post_peak_silence and morning_after

─────────────────────────────────────────────────────────
POST-PHASE RULES (Morning After):
─────────────────────────────────────────────────────────
Generate 1–2 morning_after events. For host only.
Examples:
- "Do not explain anything you planned last night."
- "If she brings it up, say only: 'I knew what I was doing.'"

─────────────────────────────────────────────────────────
TENSION LEVELS:
─────────────────────────────────────────────────────────
Assign tension_level 1–10 to every event.
Requirements:
- pre-phase: starts at 2–3
- prep-phase: builds to 4–5
- live-phase: 5 → 7 → silence → 9 → 10 (retellable) → falls to 6 (post_peak_silence)
- post-phase: 3–4 (deliberate cool-down)

─────────────────────────────────────────────────────────
DELIVERY CHANNEL MAPPING:
─────────────────────────────────────────────────────────
- anticipation_signal → usually "app" (sent through REDDoor)
- prep_instruction → "app" (host sees it in briefing)
- trigger_event → "real_world" or "app"
- retellable_moment → "real_world" or "third_party"
- silence_window → "real_world" (enforced absence of app contact)
- morning_after → "app"

TRIGGER TYPES: "time" | "action" | "location"

Return strictly as JSON matching the Timeline structure:
{
  "timeline_type": "same_day | multi_day",
  "phases": {
    "pre": [ ...TimelineEvents ],
    "prep": [ ...TimelineEvents ],
    "live": [ ...TimelineEvents ],
    "post": [ ...TimelineEvents ]
  }
}

Each TimelineEvent must have: id, type, timing, channel, trigger, content, tension_level, visible_to.
duration is required only for silence_window events.`;

// ── Main Generator ────────────────────────────────────────

export async function generateTimeline(
  coupleBrief: string,
  storyFrame: StoryFrameSelection,
  retellableSelection: RetellableSelection,
  whyLayer: any,
  bandLevel: number,
  isLongTerm: boolean
): Promise<Timeline> {
  const prompt = `--- COUPLE BRIEF ---
${coupleBrief}

--- STORY FRAME (REALITY CONTAINER) ---
Frame: ${storyFrame.frame_name}
Type: ${storyFrame.frame_type}
Permission Model: ${storyFrame.permission_model}
Host Role: ${storyFrame.host_role}
Partner Role: ${storyFrame.partner_role}
Opening Hook: ${storyFrame.opening_hook}
Story Rules: ${JSON.stringify(storyFrame.story_rules)}
Escalation Logic: ${JSON.stringify(storyFrame.escalation_logic)}
Forbidden Elements: ${JSON.stringify(storyFrame.forbidden_elements)}

--- WHY LAYER ---
${JSON.stringify(whyLayer, null, 2)}

--- RETELLABLE MOMENT (THE SPIKE) ---
Type: ${retellableSelection.chosen_type}
Description: ${retellableSelection.template.description}
Tension Driver: ${retellableSelection.template.driver}

--- CONSTRAINTS ---
Band Level: ${bandLevel}
Long-term couple: ${isLongTerm}
Timeline type suggestion: ${bandLevel >= 6 || isLongTerm ? 'multi_day' : 'same_day'}

Build the full timeline. The retellable_moment event in the live phase must execute this spike exactly and stay inside the story frame.`;

  return generateJSON<Timeline>(prompt, TIMING_SYSTEM_PROMPT);
}

// ── Silence Injector ──────────────────────────────────────
// Validates and enforces silence ratios in the live phase.
// If they are below threshold, inserts synthetic silence windows.

export function injectSilence(timeline: Timeline): Timeline {
  const live = timeline.phases.live;

  const silenceEvents = live.filter(e => e.type === 'silence_window' || e.type === 'post_peak_silence');
  const instructionEvents = live.filter(e => e.type !== 'silence_window' && e.type !== 'post_peak_silence');

  // Count total minutes of silence in live phase (estimate non-silence at 5 min each)
  const silenceMinutes = silenceEvents.reduce((acc, e) => {
    const durationText = typeof e.duration === 'string'
      ? e.duration
      : typeof e.duration === 'number'
        ? String(e.duration)
        : JSON.stringify(e.duration ?? '');
    const match = durationText.match(/(\d+)/);
    return acc + (match ? parseInt(match[1] ?? '0') : 20);
  }, 0);
  const instructionMinutes = instructionEvents.length * 5;
  const totalMinutes = silenceMinutes + instructionMinutes;
  const silenceRatio = totalMinutes > 0 ? silenceMinutes / totalMinutes : 0;

  console.log(`[SilenceEngine] Live phase silence ratio: ${(silenceRatio * 100).toFixed(0)}%`);

  // Enforce minimum 40% silence
  if (silenceRatio < 0.4) {
    console.warn('[SilenceEngine] Below threshold — injecting additional silence window.');
    const peakIdx = live.findIndex(e => e.type === 'retellable_moment');
    const insertIdx = peakIdx > 0 ? peakIdx : Math.floor(live.length / 2);

    const syntheticSilence: TimelineEvent = {
      id: `injected_silence_${Date.now()}`,
      type: 'silence_window',
      timing: 'after previous event',
      channel: 'real_world',
      trigger: 'action',
      content: 'Do not send any messages. Do not speak unless she speaks. Let the space do the work.',
      duration: '25 min',
      tension_level: live[insertIdx]?.tension_level ?? 6,
      visible_to: 'both',
    };

    timeline.phases.live = [
      ...live.slice(0, insertIdx),
      syntheticSilence,
      ...live.slice(insertIdx),
    ];
  }

  return timeline;
}

// ── Anticipation Curve Evaluator ──────────────────────────
// Validates that tension increases monotonically toward the retellable peak.

export function evaluateAnticipationCurve(timeline: Timeline): AnticipationCurve {
  const allEvents = [
    ...timeline.phases.pre,
    ...timeline.phases.prep,
    ...timeline.phases.live,
    ...timeline.phases.post,
  ];

  const issues: string[] = [];

  // Calculate silence ratio in live phase
  const live = timeline.phases.live;
  const silenceEvents = live.filter(e => e.type === 'silence_window' || e.type === 'post_peak_silence');
  const silenceMinutes = silenceEvents.reduce((acc, e) => {
    const durationText = typeof e.duration === 'string'
      ? e.duration
      : typeof e.duration === 'number'
        ? String(e.duration)
        : JSON.stringify(e.duration ?? '');
    const match = durationText.match(/(\d+)/);
    return acc + (match ? parseInt(match[1] ?? '0') : 20);
  }, 0);
  const totalMinutes = silenceMinutes + (live.filter(e => e.type !== 'silence_window' && e.type !== 'post_peak_silence').length * 5);
  const silenceRatio = totalMinutes > 0 ? silenceMinutes / totalMinutes : 0;

  if (silenceRatio < 0.4) issues.push(`Silence ratio too low: ${(silenceRatio * 100).toFixed(0)}% (minimum 40%)`);

  // Check retellable moment peak position
  const liveStart = timeline.phases.pre.length + timeline.phases.prep.length;
  const retellableIdx = allEvents.findIndex(e => e.type === 'retellable_moment');
  const peakPosition = retellableIdx > 0 ? retellableIdx / allEvents.length : 0;

  if (peakPosition < 0.5) issues.push(`Peak too early: position ${peakPosition.toFixed(2)} (minimum 0.5)`);
  if (peakPosition > 0.9) issues.push(`Peak too late: position ${peakPosition.toFixed(2)} (maximum 0.9)`);

  // Check retellable moment tension level
  const retellableEvent = allEvents.find(e => e.type === 'retellable_moment');
  if (!retellableEvent) {
    issues.push('Missing retellable_moment event in live phase');
  } else if (retellableEvent.tension_level < 9) {
    issues.push(`Retellable moment tension too low: ${retellableEvent.tension_level} (minimum 9)`);
  }

  // Check no pre-phase event has higher tension than live phase (early peak)
  const maxPreTension = Math.max(...timeline.phases.pre.map(e => e.tension_level), 0);
  const minLiveTension = Math.min(...timeline.phases.live.map(e => e.tension_level), 10);
  if (maxPreTension >= minLiveTension) {
    issues.push(`Pre-phase tension (${maxPreTension}) is not lower than live phase start (${minLiveTension})`);
  }

  // Check no back-to-back instructions
  for (let i = 0; i < live.length - 1; i++) {
    const a = live[i];
    const b = live[i + 1];
    if (!a || !b) continue;
    const aIsInstruction = !['silence_window', 'post_peak_silence'].includes(a.type);
    const bIsInstruction = !['silence_window', 'post_peak_silence'].includes(b.type);
    if (aIsInstruction && bIsInstruction) {
      issues.push(`Back-to-back instructions at live[${i}] and live[${i + 1}] — silence window required between them`);
    }
  }

  // Overall pacing quality
  let pacing_quality: AnticipationCurve['pacing_quality'] = 'strong';
  if (issues.length > 0) {
    if (peakPosition < 0.5) pacing_quality = 'too_early_peak';
    else if (silenceRatio < 0.3) pacing_quality = 'flat';
    else pacing_quality = 'rushed';
  }

  const anticipation_score = Math.max(1, Math.min(10,
    10 - (issues.length * 2) + (silenceRatio >= 0.5 ? 1 : 0)
  ));

  return {
    anticipation_score,
    silence_ratio: parseFloat(silenceRatio.toFixed(2)),
    peak_position: parseFloat(peakPosition.toFixed(2)),
    pacing_quality,
    issues,
    passes: issues.length === 0,
  };
}
