import { spawnSync } from 'child_process';
import dotenv from 'dotenv';
import fs from 'fs';
import path from 'path';

type SupportedModel = 'gpt-4o-mini' | 'gpt-4o';

interface DemoCoupleProfile {
  coupleId: string;
  relationshipLengthYears: number;
  overallBandLevel: number;
  host: {
    name: string;
    gender: string;
    bandLevel: number;
    traits: string[];
    wants: string[];
  };
  partner: {
    name: string;
    gender: string;
    bandLevel: number;
    traits: string[];
    wants: string[];
  };
  gap: string;
}

interface ScoreSummary {
  personalization: number;
  emotional_depth: number;
  novelty: number;
  coherence: number;
  desire_building: number;
  retellable_alignment: number;
  emotional_precision: number;
  voice_authority: number;
  tension_density: number;
  total: number;
  fail_reasons: string[];
  strong_points: string[];
  would_this_feel_designed_for_them: boolean;
}

interface QualityGateResult {
  passed: boolean;
  reasons: string[];
  metrics: Record<string, boolean | number>;
}

interface AttemptRecord {
  model: SupportedModel;
  attempt: number;
  generated_at: string;
  provider_hint: string;
  quality_gate: QualityGateResult;
  scores: ScoreSummary;
  selected_story_frame: string;
  selected_retellable_type: string;
  error?: string;
}

interface ExecutionPayload {
  generated_at: string;
  selected_model: SupportedModel;
  selected_attempt: number;
  provider_hint: string;
  quality_gate: QualityGateResult;
  scores: ScoreSummary;
  demo_couple: DemoCoupleProfile;
  story_frame: any;
  retellable_moment: {
    selector: any;
    mechanics: any;
  };
  timeline: any;
  timeline_debug: any;
  resilience_debug: any;
  host_output: string;
  partner_output: string;
  debug_output: any;
  generation_attempts: AttemptRecord[];
}

const ROOT_DIR = path.resolve(__dirname, '..');
const SCRIPT_PATH = path.join('scripts', 'generateDemoExperience.ts');
const TEMP_RESULT_PATH = path.join(ROOT_DIR, '.demo_experience_attempt.json');
const OUTPUT_JSON_PATH = path.join(ROOT_DIR, 'demo_experience_output.json');
const OUTPUT_MARKDOWN_PATH = path.join(ROOT_DIR, 'demo_readable_output.md');

const DEMO_COUPLE: DemoCoupleProfile = {
  coupleId: 'demo_physical_emotional_gap',
  relationshipLengthYears: 3,
  overallBandLevel: 5,
  host: {
    name: 'Adrian',
    gender: 'Male',
    bandLevel: 7,
    traits: [
      'Confident but emotionally inconsistent',
      'Likes control',
      'Likes novelty',
      'Likes anticipation'
    ],
    wants: [
      'Stronger physical intensity',
      'A mission he can execute with precision',
      'Permission to lead without sounding needy'
    ]
  },
  partner: {
    name: 'Elena',
    gender: 'Female',
    bandLevel: 5,
    traits: [
      'Emotionally deep but slower to trust',
      'Responsive to mystery',
      'Responsive to attention',
      'Responsive to subtle gestures'
    ],
    wants: [
      'Emotional certainty before escalation',
      'To feel intentionally observed',
      'To feel that something controlled is unfolding around her'
    ]
  },
  gap: 'Physical intensity versus emotional certainty'
};

function parseArg(name: string): string | null {
  const match = process.argv.find(arg => arg.startsWith(`${name}=`));
  return match ? match.slice(name.length + 1) : null;
}

function isChildMode(): boolean {
  return process.argv.includes('--child');
}

function loadExecutionEnv(): string | null {
  const candidatePaths = [
    path.join(ROOT_DIR, '.env'),
    path.join(ROOT_DIR, 'wattpad_scraper', '.env')
  ];

  for (const candidatePath of candidatePaths) {
    if (fs.existsSync(candidatePath)) {
      dotenv.config({ path: candidatePath, override: false });
      return candidatePath;
    }
  }

  return null;
}

function resolveProviderHint(): string {
  if (process.env.OPENROUTER_API_KEY) {
    return `OpenRouter (${process.env.OPENROUTER_MODEL || 'model-unspecified'})`;
  }

  if (process.env.OPENAI_API_KEY) {
    return `OpenAI (${process.env.OPENAI_MODEL || 'model-unspecified'})`;
  }

  return 'No provider configured';
}

function applyModelOverride(model: SupportedModel): void {
  if (process.env.OPENROUTER_API_KEY) {
    process.env.OPENROUTER_MODEL = `openai/${model}`;
  }

  if (process.env.OPENAI_API_KEY || !process.env.OPENROUTER_API_KEY) {
    process.env.OPENAI_MODEL = model;
  }
}

function hasRequiredHeaders(text: string): boolean {
  return ['---OPENING---', '---PREP---', '---LIVE---', '---MORNING AFTER---'].every(header => text.includes(header));
}

function containsGenericLanguage(text: string): boolean {
  const genericPhrases = [
    'deepen your connection',
    'special night',
    'bring you closer',
    'magical evening',
    'unforgettable evening',
    'romantic journey',
    'deepen your bond'
  ];

  const normalized = text.toLowerCase();
  return genericPhrases.some(phrase => normalized.includes(phrase));
}

function containsPoeticOverwrite(text: string): boolean {
  const phrases = [
    'the air tingles',
    'edge of something shared',
    'just out of reach',
    'a whisper of something unspoken',
    'an unmarked canvas',
    'waiting to be discovered',
    'the air pulses with potential',
    'echoes of anticipation',
    'open-ended tale',
    'what remains unspoken is where the heart of it lies'
  ];

  const normalized = text.toLowerCase();
  return phrases.some(phrase => normalized.includes(phrase));
}

function evaluateQuality(payload: {
  hostOutput: string;
  partnerOutput: string;
  scores: ScoreSummary;
  storyFrame: any;
  retellableSelector: any;
  timeline: any;
}): QualityGateResult {
  const reasons: string[] = [];
  const hasFullScorecard = [
    payload.scores.total,
    payload.scores.personalization,
    payload.scores.novelty,
    payload.scores.retellable_alignment,
    payload.scores.emotional_precision,
    payload.scores.voice_authority,
    payload.scores.tension_density
  ].every(value => typeof value === 'number' && Number.isFinite(value));

  const metrics: Record<string, boolean | number> = {
    total_score: payload.scores.total,
    personalization: payload.scores.personalization,
    novelty: payload.scores.novelty,
    retellable_alignment: payload.scores.retellable_alignment,
    emotional_precision: payload.scores.emotional_precision,
    voice_authority: payload.scores.voice_authority,
    tension_density: payload.scores.tension_density,
    feels_designed: payload.scores.would_this_feel_designed_for_them,
    has_story_frame: Boolean(payload.storyFrame?.frame_name),
    has_retellable: Boolean(payload.retellableSelector?.chosen_type),
    has_timeline: Boolean(payload.timeline?.timeline_type),
    host_structure: hasRequiredHeaders(payload.hostOutput),
    partner_structure: hasRequiredHeaders(payload.partnerOutput),
    generic_language_detected: containsGenericLanguage(payload.hostOutput) || containsGenericLanguage(payload.partnerOutput),
    poetic_overwrite_detected: containsPoeticOverwrite(payload.partnerOutput),
    has_full_scorecard: hasFullScorecard,
    host_length: payload.hostOutput.length,
    partner_length: payload.partnerOutput.length,
    strong_point_count: payload.scores.strong_points.length
  };

  if (hasFullScorecard) {
    if ((payload.scores.total as number) < 7.2) {
      reasons.push(`weighted score too low (${payload.scores.total})`);
    }
    if ((payload.scores.personalization as number) < 7) {
      reasons.push(`personalization too low (${payload.scores.personalization})`);
    }
    if ((payload.scores.novelty as number) < 7) {
      reasons.push(`novelty too low (${payload.scores.novelty})`);
    }
    if ((payload.scores.retellable_alignment as number) < 7) {
      reasons.push(`retellable alignment too low (${payload.scores.retellable_alignment})`);
    }
    if ((payload.scores.emotional_precision as number) < 7) {
      reasons.push(`emotional precision too low (${payload.scores.emotional_precision})`);
    }
    if ((payload.scores.voice_authority as number) < 7) {
      reasons.push(`voice authority too low (${payload.scores.voice_authority})`);
    }
    if ((payload.scores.tension_density as number) < 7) {
      reasons.push(`tension density too low (${payload.scores.tension_density})`);
    }
  } else {
    if (!payload.scores.would_this_feel_designed_for_them) {
      reasons.push('scoring layer says the output does not feel designed for them');
    }
    if (payload.scores.strong_points.length < 2) {
      reasons.push('partial scorecard did not produce enough strong points to trust the output');
    }
  }
  if (!hasRequiredHeaders(payload.hostOutput)) {
    reasons.push('host output is missing REDDoor phase headers');
  }
  if (!hasRequiredHeaders(payload.partnerOutput)) {
    reasons.push('partner output is missing REDDoor phase headers');
  }
  if (!payload.storyFrame?.frame_name) {
    reasons.push('story frame missing from debug output');
  }
  if (!payload.retellableSelector?.chosen_type) {
    reasons.push('retellable selector missing from debug output');
  }
  if (!payload.timeline?.timeline_type) {
    reasons.push('timeline missing from debug output');
  }
  if ((metrics.generic_language_detected as boolean) === true) {
    reasons.push('generic romance language detected');
  }
  if ((metrics.poetic_overwrite_detected as boolean) === true) {
    reasons.push('partner output drifted into poetic generic language');
  }
  if (payload.hostOutput.length < 250) {
    reasons.push('host output is too thin');
  }
  if (payload.partnerOutput.length < 250) {
    reasons.push('partner output is too thin');
  }
  if (payload.scores.fail_reasons.length > 0) {
    reasons.push(...payload.scores.fail_reasons.map(reason => `score fail: ${reason}`));
  }

  return {
    passed: reasons.length === 0,
    reasons,
    metrics
  };
}

function formatEventLine(event: any): string {
  const timing = event?.timing || 'unspecified timing';
  const type = event?.type || 'event';
  const channel = event?.channel || 'unknown channel';
  const content = typeof event?.content === 'string' ? event.content.trim() : '';
  const duration = event?.duration ? ` | duration: ${event.duration}` : '';
  return `- ${timing} | ${type} | ${channel}${duration}\\n  ${content}`;
}

function renderTimelineSummary(timeline: any): string {
  if (!timeline?.phases) {
    return 'Timeline unavailable.';
  }

  const phaseOrder = [
    ['Pre', timeline.phases.pre || []],
    ['Prep', timeline.phases.prep || []],
    ['Live', timeline.phases.live || []],
    ['Post', timeline.phases.post || []]
  ] as Array<[string, any[]]>;

  return phaseOrder
    .map(([label, events]) => {
      const lines = events.length > 0 ? events.map(formatEventLine).join('\n') : '- No events';
      return `## ${label}\n\n${lines}`;
    })
    .join('\n\n');
}

function renderReadableOutput(payload: ExecutionPayload): string {
  const storyFrame = payload.story_frame;
  const retellableSelector = payload.retellable_moment.selector;
  const retellableMechanics = payload.retellable_moment.mechanics;
  const timelineDebug = payload.timeline_debug;
  const scoreLines = [
    `- Model: ${payload.selected_model}`,
    `- Weighted score: ${payload.scores.total}`,
    `- Personalization: ${payload.scores.personalization}`,
    `- Novelty: ${payload.scores.novelty}`,
    `- Retellable alignment: ${payload.scores.retellable_alignment}`,
    `- Emotional precision: ${payload.scores.emotional_precision}`,
    `- Voice authority: ${payload.scores.voice_authority}`,
    `- Tension density: ${payload.scores.tension_density}`,
    `- Feels designed for them: ${payload.scores.would_this_feel_designed_for_them ? 'yes' : 'no'}`
  ].join('\n');

  const attemptLines = payload.generation_attempts
    .map(attempt => `- Attempt ${attempt.attempt} with ${attempt.model}: score ${attempt.scores.total}, frame ${attempt.selected_story_frame}, retellable ${attempt.selected_retellable_type}, gate ${attempt.quality_gate.passed ? 'pass' : 'retry'}`)
    .join('\n');

  return [
    '# Story Frame',
    '',
    `**${storyFrame?.frame_name || 'Unknown frame'}**`,
    '',
    `- Type: ${storyFrame?.frame_type || 'unknown'}`,
    `- Host role: ${storyFrame?.host_role || 'unknown'}`,
    `- Partner role: ${storyFrame?.partner_role || 'unknown'}`,
    `- Permission model: ${storyFrame?.permission_model || 'unknown'}`,
    `- Opening hook: ${storyFrame?.opening_hook || 'unknown'}`,
    `- Psychological function: ${storyFrame?.psychological_function || 'unknown'}`,
    `- Confidence: ${storyFrame?.frame_confidence_score ?? 'n/a'}/10`,
    '',
    '# Retellable Moment',
    '',
    `- Selector type: ${retellableSelector?.chosen_type || 'unknown'}`,
    `- Selector reason: ${retellableSelector?.reason || 'unknown'}`,
    `- Alignment: ${storyFrame?.retellable_alignment || 'unknown'}`,
    `- Setup: ${retellableMechanics?.setup || 'Unavailable'}`,
    `- Execution: ${retellableMechanics?.execution || 'Unavailable'}`,
    `- Reveal: ${retellableMechanics?.reveal || 'Unavailable'}`,
    `- Expected effect: ${retellableMechanics?.expected_effect || 'Unavailable'}`,
    '',
    '# Timeline Summary',
    '',
    `- Timeline type: ${payload.timeline?.timeline_type || 'unknown'}`,
    `- Anticipation score: ${timelineDebug?.anticipation_score ?? 'n/a'}`,
    `- Silence ratio: ${timelineDebug?.silence_ratio ?? 'n/a'}`,
    `- Peak position: ${timelineDebug?.peak_position ?? 'n/a'}`,
    `- Pacing quality: ${timelineDebug?.pacing_quality ?? 'n/a'}`,
    '',
    renderTimelineSummary(payload.timeline),
    '',
    '# Host Letter',
    '',
    payload.host_output,
    '',
    '# Partner Letter',
    '',
    payload.partner_output,
    '',
    '# Debug Summary',
    '',
    '## Quality Gate',
    '',
    `- Passed: ${payload.quality_gate.passed ? 'yes' : 'no'}`,
    ...payload.quality_gate.reasons.map(reason => `- ${reason}`),
    '',
    '## Scorecard',
    '',
    scoreLines,
    '',
    '## Strong Points',
    '',
    ...(payload.scores.strong_points.length > 0 ? payload.scores.strong_points.map(point => `- ${point}`) : ['- None captured']),
    '',
    '## Resilience',
    '',
    `- Retellable protected: ${payload.resilience_debug?.retellable_protected ?? 'n/a'}`,
    `- Resilience score: ${payload.resilience_debug?.resilience_score ?? 'n/a'}`,
    `- Fallback coverage: ${payload.resilience_debug?.fallback_coverage ?? 'n/a'}`,
    '',
    '## Generation Attempts',
    '',
    attemptLines,
    ''
  ].join('\n');
}

function writeFinalArtifacts(payload: ExecutionPayload): void {
  fs.writeFileSync(OUTPUT_JSON_PATH, JSON.stringify(payload, null, 2), 'utf8');
  fs.writeFileSync(OUTPUT_MARKDOWN_PATH, renderReadableOutput(payload), 'utf8');
}

function readAttemptPayload(): ExecutionPayload {
  return JSON.parse(fs.readFileSync(TEMP_RESULT_PATH, 'utf8')) as ExecutionPayload;
}

async function runChildMode(model: SupportedModel, attempt: number): Promise<void> {
  loadExecutionEnv();
  applyModelOverride(model);

  const providerHint = resolveProviderHint();
  if (providerHint === 'No provider configured') {
    throw new Error('No API provider configured. Provide a usable .env before generating the demo experience.');
  }

  const { runExperience } = require('../src/vera/engine') as typeof import('../src/vera/engine');
  const { scoreExperience } = require('../src/utils/scoring') as typeof import('../src/utils/scoring');

  const experience: any = await runExperience(DEMO_COUPLE.coupleId);
  const hostOutput = experience.hostLetter ?? experience.host_letter ?? '';
  const partnerOutput = experience.partnerLetter ?? experience.partner_letter ?? '';
  const debugOutput = experience.debug || {};
  const scores = await scoreExperience(
    hostOutput,
    partnerOutput,
    debugOutput.gap_intelligence,
    debugOutput.why_layer
  );

  const qualityGate = evaluateQuality({
    hostOutput,
    partnerOutput,
    scores,
    storyFrame: debugOutput.story_frame,
    retellableSelector: debugOutput.retellable_selection,
    timeline: debugOutput.timeline
  });

  const payload: ExecutionPayload = {
    generated_at: new Date().toISOString(),
    selected_model: model,
    selected_attempt: attempt,
    provider_hint: providerHint,
    quality_gate: qualityGate,
    scores,
    demo_couple: DEMO_COUPLE,
    story_frame: debugOutput.story_frame,
    retellable_moment: {
      selector: debugOutput.retellable_selection,
      mechanics: debugOutput.selected_mechanics?.retellableMoment ?? null
    },
    timeline: debugOutput.timeline,
    timeline_debug: debugOutput.timeline_debug,
    resilience_debug: debugOutput.resilience_debug,
    host_output: hostOutput,
    partner_output: partnerOutput,
    debug_output: debugOutput,
    generation_attempts: []
  };

  fs.writeFileSync(TEMP_RESULT_PATH, JSON.stringify(payload, null, 2), 'utf8');
}

function runChildProcess(model: SupportedModel, attempt: number): ExecutionPayload {
  if (fs.existsSync(TEMP_RESULT_PATH)) {
    fs.unlinkSync(TEMP_RESULT_PATH);
  }

  const tsNodeBin = path.join(ROOT_DIR, 'node_modules', 'ts-node', 'dist', 'bin.js');
  const child = spawnSync(
    process.execPath,
    [tsNodeBin, '--transpile-only', '--compilerOptions', '{"rootDir":"."}', SCRIPT_PATH, '--child', `--model=${model}`, `--attempt=${attempt}`],
    {
      cwd: ROOT_DIR,
      env: process.env,
      encoding: 'utf8',
      maxBuffer: 1024 * 1024 * 20
    }
  );

  if (child.status !== 0) {
    throw new Error((child.stderr || child.stdout || `Child generation failed for ${model}`).trim());
  }

  if (!fs.existsSync(TEMP_RESULT_PATH)) {
    throw new Error(`Child generation completed without writing ${TEMP_RESULT_PATH}`);
  }

  return readAttemptPayload();
}

function pickBetterAttempt(currentBest: ExecutionPayload | null, candidate: ExecutionPayload): ExecutionPayload {
  if (!currentBest) {
    return candidate;
  }

  if (candidate.quality_gate.passed && !currentBest.quality_gate.passed) {
    return candidate;
  }
  if (!candidate.quality_gate.passed && currentBest.quality_gate.passed) {
    return currentBest;
  }
  if (candidate.scores.total > currentBest.scores.total) {
    return candidate;
  }
  return currentBest;
}

async function runParentMode(): Promise<void> {
  const envPath = loadExecutionEnv();
  if (!process.env.OPENROUTER_API_KEY && !process.env.OPENAI_API_KEY) {
    throw new Error(`No API key configured. Checked environment files starting with ${envPath || 'none found'}.`);
  }

  const plan: Array<{ model: SupportedModel; attempts: number }> = [
    { model: 'gpt-4o-mini', attempts: 2 },
    { model: 'gpt-4o', attempts: 2 }
  ];

  const attempts: AttemptRecord[] = [];
  let bestPayload: ExecutionPayload | null = null;
  let selectedPayload: ExecutionPayload | null = null;

  for (const stage of plan) {
    for (let attempt = 1; attempt <= stage.attempts; attempt += 1) {
      console.log(`[DemoExperience] Running ${stage.model} attempt ${attempt}...`);
      try {
        const payload = runChildProcess(stage.model, attempt);
        attempts.push({
          model: payload.selected_model,
          attempt: payload.selected_attempt,
          generated_at: payload.generated_at,
          provider_hint: payload.provider_hint,
          quality_gate: payload.quality_gate,
          scores: payload.scores,
          selected_story_frame: payload.story_frame?.frame_name || 'unknown',
          selected_retellable_type: payload.retellable_moment.selector?.chosen_type || 'unknown'
        });

        payload.generation_attempts = [...attempts];
        bestPayload = pickBetterAttempt(bestPayload, payload);

        if (payload.quality_gate.passed) {
          selectedPayload = payload;
          break;
        }

        console.warn(`[DemoExperience] Quality gate failed for ${stage.model} attempt ${attempt}: ${payload.quality_gate.reasons.join('; ')}`);
      } catch (error) {
        const message = error instanceof Error ? error.message : String(error);
        attempts.push({
          model: stage.model,
          attempt,
          generated_at: new Date().toISOString(),
          provider_hint: 'child failure',
          quality_gate: {
            passed: false,
            reasons: [message],
            metrics: {}
          },
          scores: {
            personalization: 0,
            emotional_depth: 0,
            novelty: 0,
            coherence: 0,
            desire_building: 0,
            retellable_alignment: 0,
            emotional_precision: 0,
            voice_authority: 0,
            tension_density: 0,
            total: 0,
            fail_reasons: [message],
            strong_points: [],
            would_this_feel_designed_for_them: false
          },
          selected_story_frame: 'generation failed',
          selected_retellable_type: 'generation failed',
          error: message
        });
        console.warn(`[DemoExperience] Attempt ${attempt} on ${stage.model} failed before scoring: ${message}`);
      }
    }

    if (selectedPayload) {
      break;
    }
  }

  const finalPayload = selectedPayload ?? bestPayload;
  if (!finalPayload) {
    throw new Error('No demo payload was generated.');
  }

  finalPayload.generation_attempts = attempts;
  writeFinalArtifacts(finalPayload);

  console.log(`[DemoExperience] Selected ${finalPayload.selected_model} attempt ${finalPayload.selected_attempt}.`);
  console.log(`[DemoExperience] Story frame: ${finalPayload.story_frame?.frame_name || 'unknown'} | Retellable: ${finalPayload.retellable_moment.selector?.chosen_type || 'unknown'}`);
  console.log(`[DemoExperience] Score: ${finalPayload.scores.total} | Quality gate: ${finalPayload.quality_gate.passed ? 'pass' : 'best available fallback'}`);
  console.log(`[DemoExperience] Wrote ${OUTPUT_JSON_PATH}`);
  console.log(`[DemoExperience] Wrote ${OUTPUT_MARKDOWN_PATH}`);
}

async function main(): Promise<void> {
  if (isChildMode()) {
    const model = (parseArg('--model') || 'gpt-4o-mini') as SupportedModel;
    const attempt = Number.parseInt(parseArg('--attempt') || '1', 10);
    await runChildMode(model, Number.isNaN(attempt) ? 1 : attempt);
    return;
  }

  await runParentMode();
}

main().catch(error => {
  console.error('[DemoExperience] Failed:', error instanceof Error ? error.message : error);
  process.exitCode = 1;
});