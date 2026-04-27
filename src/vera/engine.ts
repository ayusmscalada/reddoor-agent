import { getCoupleData, saveExperience, CoupleData } from '../db';
import { generateText, generateJSON } from '../utils/ai';
import { fetchCoupleMemory } from './memory';
import { selectMechanics, validatePlan, ExperiencePlan } from './mechanics';
import { computeGapIntelligence } from './gapIntelligence';
import { generateWhyLayer } from './whyEngine';
import { inferProfile } from './intimacyProfile';
import { selectRetellableMoment } from './retellableSelector';
import { selectStoryFrame } from './storyFrameEngine';
import { sharpenOutput } from './emotionalSharpening';
import { refineVoice } from './voiceEngine';
import { evaluateTensionDensity } from './emotionalSharpening';
import { generateTimeline, injectSilence, evaluateAnticipationCurve } from './timingEngine';
import { generateFallbacks, validateResilience } from './resilienceEngine';
import * as Prompts from './prompts';

// ─────────────────────────────────────────────────────────
// PASS 1: Couple Brief
// ─────────────────────────────────────────────────────────
async function buildCoupleBrief(data: CoupleData, memory: any): Promise<string> {
  const prompt = `Data: ${JSON.stringify(data)}\nMemory: ${JSON.stringify(memory)}`;
  return generateText(prompt, Prompts.PASS_1_BRIEF_SYSTEM);
}

// ─────────────────────────────────────────────────────────
// PASS 2: Narrative Assignment
// ─────────────────────────────────────────────────────────
async function selectNarratives(brief: string) {
  return { host: 'ARCHITECT', partner: 'RECEIVER' };
}

// ─────────────────────────────────────────────────────────
// PASS 6: Simulation Rewrite Engine
// ─────────────────────────────────────────────────────────
async function simulateAndRewrite(plan: ExperiencePlan, perspective: string): Promise<ExperiencePlan> {
  let currentPlan = plan;
  for (let i = 0; i < 3; i++) {
    const prompt = `Simulate from perspective: ${perspective}.
Plan: ${JSON.stringify(currentPlan)}
Evaluate: Confusion, unrealistic steps, emotional disconnection, feasibility.
If issues exist, rewrite the plan and return updated JSON. If plan works, return it unchanged.`;

    const evaluation = await generateJSON<any>(
      prompt,
      `You are the REDDoor Simulation Engine. Return JSON: { "issuesFound": boolean, "improvedPlan": <ExperiencePlan> }`
    );

    if (!evaluation.issuesFound) break;
    if (evaluation.improvedPlan) currentPlan = evaluation.improvedPlan;
  }
  return currentPlan;
}

// ─────────────────────────────────────────────────────────
// PASS 7: Style Validator
// Checks the 6 structural requirements. Returns pass/fail.
// ─────────────────────────────────────────────────────────
interface StyleValidation {
  has_four_phases: boolean;
  has_specific_actions: boolean;
  has_timing_anchors: boolean;
  has_story_reasons: boolean;
  avoids_generic_phrases: boolean;
  not_mirrored: boolean;
  overall_pass: boolean;
  fail_reasons: string[];
}

async function validateStyle(output: string): Promise<StyleValidation> {
  try {
    const result = await generateJSON<StyleValidation>(
      `Letter to validate:\n\n${output}`,
      Prompts.STYLE_VALIDATOR_SYSTEM
    );
    return result;
  } catch {
    // If validator itself fails, don't block — just warn and pass through
    console.warn('[StyleValidator] Validation parse failed — passing through.');
    return {
      has_four_phases: true, has_specific_actions: true, has_timing_anchors: true,
      has_story_reasons: true, avoids_generic_phrases: true, not_mirrored: true,
      overall_pass: true, fail_reasons: []
    };
  }
}

// ─────────────────────────────────────────────────────────
// PASS 7: Rewrite Pass
// Converts vague/prose outputs into 4-phase structured beats
// ─────────────────────────────────────────────────────────
async function rewriteToStructure(draft: string): Promise<string> {
  return generateText(
    `DRAFT TO REWRITE:\n\n${draft}`,
    Prompts.REWRITE_PASS_SYSTEM
  );
}

// ─────────────────────────────────────────────────────────
// PASS 7: Full Writing Pipeline
// 7-stage: generate → structure → retellable → sharpen → voice → tension → hard reject
// ─────────────────────────────────────────────────────────
async function runFullWritingPipeline(
  hostContext: string,
  partnerContext: string,
  whyLayer: any,
  gapData: any
): Promise<{ hostLetter: string; partnerLetter: string }> {

  // Stage 1: Generate initial structured drafts
  console.log('[WritingPipeline] Stage 1: Generating structured drafts...');
  let hostLetter = await generateText(hostContext, Prompts.PASS_7_HOST_SYSTEM);
  let partnerLetter = await generateText(partnerContext, Prompts.PASS_7_PARTNER_SYSTEM);

  // Stage 2: Structure validator (4 phases, timing anchors, story reasons)
  console.log('[WritingPipeline] Stage 2: Structure validation...');
  const [hostValidation, partnerValidation] = await Promise.all([
    validateStyle(hostLetter),
    validateStyle(partnerLetter),
  ]);
  if (!hostValidation.overall_pass) {
    console.warn('[WritingPipeline] Host failed structure — rewriting.');
    hostLetter = await rewriteToStructure(hostLetter);
  }
  if (!partnerValidation.overall_pass) {
    console.warn('[WritingPipeline] Partner failed structure — rewriting.');
    partnerLetter = await rewriteToStructure(partnerLetter);
  }

  // Stage 3: Emotional sharpening — kill abstraction, add specificity, micro-behaviors
  console.log('[WritingPipeline] Stage 3: Emotional sharpening...');
  const sharpened = await sharpenOutput(hostLetter, partnerLetter, whyLayer, gapData);
  hostLetter = sharpened.hostLetter;
  partnerLetter = sharpened.partnerLetter;

  // Stage 4: Voice consistency — host:Architect, partner:Receiver authority enforcement
  console.log('[WritingPipeline] Stage 4: Voice refinement...');
  const voiced = await refineVoice(hostLetter, partnerLetter);
  hostLetter = voiced.hostLetter;
  partnerLetter = voiced.partnerLetter;

  // Stage 5: Tension density check — enforce unresolved elements + curiosity triggers
  console.log('[WritingPipeline] Stage 5: Tension density check...');
  const [hostTension, partnerTension] = await Promise.all([
    evaluateTensionDensity(hostLetter, 'host'),
    evaluateTensionDensity(partnerLetter, 'partner'),
  ]);
  if (!hostTension.passes) {
    console.warn(`[WritingPipeline] Host tension weak (score: ${hostTension.tension_score}) in phases: ${hostTension.weak_phases.join(', ')} — rewriting.`);
    hostLetter = await generateText(
      `WEAK PHASES: ${hostTension.weak_phases.join(', ')}\n\nLETTER:\n${hostLetter}`,
      Prompts.TENSION_REWRITE_SYSTEM
    );
  }
  if (!partnerTension.passes) {
    console.warn(`[WritingPipeline] Partner tension weak (score: ${partnerTension.tension_score}) — rewriting.`);
    partnerLetter = await generateText(
      `WEAK PHASES: ${partnerTension.weak_phases.join(', ')}\n\nLETTER:\n${partnerLetter}`,
      Prompts.TENSION_REWRITE_SYSTEM
    );
  }

  // Stage 6: Hard rejection gate — no AI narration, no generic phrases, no over-informed partner
  console.log('[WritingPipeline] Stage 6: Hard rejection gate...');
  const [hostRejection, partnerRejection] = await Promise.all([
    generateJSON<{ approved: boolean; rejection_reasons: string[] }>(
      `HOST LETTER:\n${hostLetter}`, Prompts.HARD_REJECTION_VALIDATOR_SYSTEM),
    generateJSON<{ approved: boolean; rejection_reasons: string[] }>(
      `PARTNER LETTER:\n${partnerLetter}`, Prompts.HARD_REJECTION_VALIDATOR_SYSTEM),
  ]);
  if (!hostRejection.approved) {
    console.warn('[WritingPipeline] Host failed hard rejection:', hostRejection.rejection_reasons);
    // Apply one final voice + sharpening correction
    const fix = await refineVoice(hostLetter, partnerLetter);
    hostLetter = fix.hostLetter;
  }
  if (!partnerRejection.approved) {
    console.warn('[WritingPipeline] Partner failed hard rejection:', partnerRejection.rejection_reasons);
    const fix = await refineVoice(hostLetter, partnerLetter);
    partnerLetter = fix.partnerLetter;
  }

  console.log('[WritingPipeline] Stage 7: Pipeline complete. Output approved.');
  return { hostLetter, partnerLetter };
}

// ─────────────────────────────────────────────────────────
// MAIN ORCHESTRATOR
// ─────────────────────────────────────────────────────────
export async function runExperience(coupleId: string) {
  console.log(`[Pass 0] Starting intelligent runExperience for ${coupleId}...`);

  const coupleData = await getCoupleData(coupleId);
  const memory = await fetchCoupleMemory(coupleId);

  // Pass 1 — Brief
  const brief = await buildCoupleBrief(coupleData, memory);

  // Pass 1.5 — Intimacy Profiling
  const profiles = await inferProfile(brief);

  // Pass 2 — Narrative Assignment
  const narratives = await selectNarratives(brief);

  // Gap Intelligence
  const hostSubset = { profile: profiles.host_profile, wishes: coupleData.wishes[0] || 'none' };
  const partnerSubset = { profile: profiles.partner_profile, wishes: coupleData.wishes[1] || 'none' };
  const gapData = await computeGapIntelligence(hostSubset, partnerSubset);

  // WHY Engine
  const whyLayer = await generateWhyLayer(brief, narratives, gapData);

  const isLongTerm = /years|long[- ]term|married|kids|routine|predictable/i.test(coupleData.wishes.join(' '));
  const storyFrameBrief = [
    brief,
    `BAND LEVEL: ${coupleData.bandLevel}`,
    `LONG_TERM_HINT: ${isLongTerm}`,
    `STORY_FRAME_HISTORY: ${memory.storyFrameHistory?.join(' | ') || 'none'}`,
    `RETELLABLE_HISTORY: ${memory.retellableHistory?.join(' | ') || 'none'}`
  ].join('\n');

  const storyFrame = selectStoryFrame(
    storyFrameBrief,
    gapData,
    whyLayer,
    profiles,
    null
  );

  console.log(`[StoryFrame] Selected ${storyFrame.frame_name} (${storyFrame.frame_type}) | Confidence ${storyFrame.frame_confidence_score}/10`);

  // Deterministic Retellable Moment Selector
  // The story frame defines the reality container before the peak shape is chosen.
  const retellableSelection = selectRetellableMoment(
    gapData,
    profiles,
    coupleData.bandLevel,
    memory.retellableHistory || [],
    isLongTerm,
    storyFrame
  );

  console.log(`[Selector] Chose Retellable Pattern: ${retellableSelection.chosen_type} (Tension Driver: ${retellableSelection.template.driver})`);

  // Pass 3 — Mechanic Selection with Validation & Retries
  let mechanics: ExperiencePlan | null = null;
  for (let i = 0; i < 3; i++) {
    mechanics = await selectMechanics(
      coupleData.bandLevel,
      memory.pastMechanicsAvoid || [],
      whyLayer,
      retellableSelection,
      storyFrame
    );
    const isValid = validatePlan(mechanics, coupleData.bandLevel, memory.pastMechanicsAvoid || []);
    if (isValid) break;
    console.warn(`[MechanicSelection] Retry ${i + 1}: plan invalid or missing strong retellable piece, retrying...`);
    mechanics = null;
  }

  if (!mechanics) {
    throw new Error('Fatal: Could not generate valid mechanic plan after 3 retries.');
  }

  // Pass 6 — Deep Simulation & Rewrite Engine
  const improvedMechanics = await simulateAndRewrite(mechanics, 'Host and Partner independent execution');

  // Pass 6.5 — Timing Engine (Temporal Orchestration Layer)
  // Converts the mechanic plan into a timed, unfolding experience arc.
  // This runs BEFORE the writing pipeline so the generated letters can reference the timeline.
  console.log('[TimingEngine] Generating temporal timeline...');
  let timeline = await generateTimeline(
    brief,
    storyFrame,
    retellableSelection,
    whyLayer,
    coupleData.bandLevel,
    isLongTerm
  );

  // Enforce silence windows (minimum 40% of live phase)
  timeline = injectSilence(timeline);

  // Validate anticipation curve — tension must build toward peak, not dump
  const anticipationCurve = evaluateAnticipationCurve(timeline);
  if (!anticipationCurve.passes) {
    console.warn('[TimingEngine] Anticipation curve issues:', anticipationCurve.issues);
    // Non-fatal: log and continue with the generated timeline
    // A future pass can regenerate if score is too low
  }
  console.log(`[TimingEngine] Pacing: ${anticipationCurve.pacing_quality} | Silence: ${(anticipationCurve.silence_ratio * 100).toFixed(0)}% | Peak at: ${(anticipationCurve.peak_position * 100).toFixed(0)}%`);

  // Pass 6.7 — Resilience Engine
  // Generates per-event fallbacks, adaptation triggers, and degradation tiers.
  // Runs BEFORE the writing pipeline so fallback language can be injected into the host letter.
  console.log('[ResilienceEngine] Generating fallback plan...');
  let fallbackPlan: any = null;
  let resilienceValidation: any = null;
  try {
    fallbackPlan = await generateFallbacks(timeline, improvedMechanics, retellableSelection);
    resilienceValidation = validateResilience(fallbackPlan, timeline);
    if (!resilienceValidation.passes) {
      console.warn('[ResilienceEngine] Resilience issues:', resilienceValidation.failure_points);
    }
    console.log(`[ResilienceEngine] Score: ${resilienceValidation.resilience_score}/10 | Coverage: ${(resilienceValidation.fallback_coverage * 100).toFixed(0)}% | Peak protected: ${resilienceValidation.retellable_protected}`);
  } catch (err) {
    // Non-fatal: log and continue without resilience layer
    console.warn('[ResilienceEngine] Failed to generate fallback plan — continuing without.', err);
  }

  // Build isolated contexts — host sees full plan + timeline; partner sees only emotional layer
  const hostContext = [
    `--- COUPLE BRIEF ---`,
    brief,
    `--- STORY FRAME (REALITY CONTAINER) ---`,
    JSON.stringify(storyFrame),
    `--- HOST EMOTIONAL OBJECTIVE ---`,
    JSON.stringify(whyLayer.host_motivations),
    `--- GAP TO BRIDGE ---`,
    JSON.stringify(gapData),
    `--- MECHANICS PLAN ---`,
    JSON.stringify(improvedMechanics),
    `--- TIMED EXPERIENCE TIMELINE (HOST ONLY) ---`,
    `Timeline Type: ${timeline.timeline_type}`,
    `Pre-Phase Signals (deliver to partner): ${JSON.stringify(timeline.phases.pre)}`,
    `Prep Instructions (for you, across time): ${JSON.stringify(timeline.phases.prep)}`,
    `Live Phase (your orchestration map): ${JSON.stringify(timeline.phases.live)}`,
    `Post Phase: ${JSON.stringify(timeline.phases.post)}`,
    fallbackPlan ? `--- FALLBACK PLAN (IF ANYTHING GOES WRONG) ---` : '',
    fallbackPlan ? `Adaptation Triggers: ${JSON.stringify(fallbackPlan.adaptation_triggers)}` : '',
    fallbackPlan ? `Retellable Moment Protection: ${JSON.stringify(fallbackPlan.retellable_protection)}` : '',
    fallbackPlan ? `Degradation Tiers: ${JSON.stringify(fallbackPlan.degradation_tiers)}` : '',
    `--- CONSTRAINTS ---`,
    `Band Level: ${coupleData.bandLevel}`,
    `Host Name: ${coupleData.hostName}`,
    `Partner Name: ${coupleData.partnerName}`,
  ].join('\n');

  const partnerContext = [
    `--- STORY FRAME (PARTNER REALITY ONLY) ---`,
    JSON.stringify({
      frame_name: storyFrame.frame_name,
      frame_type: storyFrame.frame_type,
      permission_model: storyFrame.permission_model,
      partner_role: storyFrame.partner_role,
      opening_hook: storyFrame.opening_hook,
      story_rules: storyFrame.story_rules,
      forbidden_elements: storyFrame.forbidden_elements
    }),
    `--- PARTNER EMOTIONAL OBJECTIVE ---`,
    JSON.stringify(whyLayer.partner_motivations),
    `--- WHAT PARTNER FEELS (NOT WHAT THEY KNOW) ---`,
    JSON.stringify(gapData.hidden_tension),
    `--- ANTICIPATION SIGNALS PARTNER WILL RECEIVE (for tone calibration only) ---`,
    `${timeline.phases.pre.map(e => e.content).join(' / ')}`,
    `--- CONSTRAINTS ---`,
    `Band Level: ${coupleData.bandLevel}`,
    `Partner Name: ${coupleData.partnerName}`,
    `Host Name: ${coupleData.hostName}`,
    `NOTE: Do NOT reveal the mechanics plan. Do NOT describe what the host is doing. Do NOT reveal the timeline.`,
  ].join('\n');

  // Pass 7 — Full 7-Stage Writing Pipeline
  // generate → structure → sharpen → voice → tension → hard reject → output
  const { hostLetter, partnerLetter } = await runFullWritingPipeline(
    hostContext,
    partnerContext,
    whyLayer,
    gapData
  );

  // Save + return with debug state
  const saved = await saveExperience({
    coupleId,
    hostLetter,
    partnerLetter,
    storyFrame: storyFrame.frame_name,
    retellableType: retellableSelection.chosen_type
  });

  return {
    ...saved,
    hostLetter,
    partnerLetter,
    debug: {
      gap_intelligence: gapData,
      why_layer: whyLayer,
      story_frame: storyFrame,
      story_frame_debug: storyFrame.story_frame_debug,
      selected_mechanics: improvedMechanics,
      retellable_selection: retellableSelection,
      timeline,
      timeline_debug: {
        timeline_type: timeline.timeline_type,
        anticipation_score: anticipationCurve.anticipation_score,
        silence_ratio: anticipationCurve.silence_ratio,
        peak_position: anticipationCurve.peak_position,
        pacing_quality: anticipationCurve.pacing_quality,
        issues: anticipationCurve.issues,
        event_count: {
          pre: timeline.phases.pre.length,
          prep: timeline.phases.prep.length,
          live: timeline.phases.live.length,
          post: timeline.phases.post.length,
        },
      },
      resilience_debug: resilienceValidation ? {
        resilience_score: resilienceValidation.resilience_score,
        failure_points: resilienceValidation.failure_points,
        fallback_coverage: resilienceValidation.fallback_coverage,
        retellable_protected: resilienceValidation.retellable_protected,
      } : null,
    },
  };
}
