import { spawnSync } from 'child_process';
import dotenv from 'dotenv';
import fs from 'fs';
import path from 'path';

type Winner = 'A' | 'B';

interface CriterionAnalysis {
  candidate_a: number;
  candidate_b: number;
  winner: Winner | 'tie';
  reason: string;
}

interface JudgeSummary {
  story_frame: string;
  retellable_moment: string;
  strongest_edge: string;
  principal_risk: string;
}

interface ComparisonJudgement {
  candidate_a_summary: JudgeSummary;
  candidate_b_summary: JudgeSummary;
  criteria: {
    emotional_precision: CriterionAnalysis;
    retellable_moment_strength: CriterionAnalysis;
    host_authority: CriterionAnalysis;
    partner_mystery_tension: CriterionAnalysis;
    story_frame_fit: CriterionAnalysis;
    real_world_executability: CriterionAnalysis;
    designed_for_them: CriterionAnalysis;
  };
  winner: Winner;
  winner_analysis: string;
  emotional_difference: string;
  investor_memory_reason: string;
  canonical_reason: string;
}

interface ExecutionPayload {
  generated_at: string;
  selected_model: string;
  selected_attempt: number;
  provider_hint: string;
  quality_gate: {
    passed: boolean;
    reasons: string[];
    metrics: Record<string, boolean | number | null>;
  };
  scores: {
    personalization?: number | null;
    emotional_depth?: number | null;
    novelty?: number | null;
    coherence?: number | null;
    desire_building?: number | null;
    retellable_alignment?: number | null;
    emotional_precision?: number | null;
    voice_authority?: number | null;
    tension_density?: number | null;
    total?: number | null;
    fail_reasons: string[];
    strong_points: string[];
    would_this_feel_designed_for_them: boolean;
  };
  demo_couple: any;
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
}

const ROOT_DIR = path.resolve(__dirname, '..');
const TS_NODE_BIN = path.join(ROOT_DIR, 'node_modules', 'ts-node', 'dist', 'bin.js');
const GENERATE_SCRIPT = path.join('scripts', 'generateDemoExperience.ts');
const TEMP_RESULT_PATH = path.join(ROOT_DIR, '.demo_experience_attempt.json');
const CANONICAL_JSON_PATH = path.join(ROOT_DIR, 'demo_experience_output.json');
const CANONICAL_MD_PATH = path.join(ROOT_DIR, 'demo_readable_output.md');
const COMPARISON_MD_PATH = path.join(ROOT_DIR, 'demo_comparison.md');

function loadExecutionEnv(): void {
  for (const candidatePath of [path.join(ROOT_DIR, '.env'), path.join(ROOT_DIR, 'wattpad_scraper', '.env')]) {
    if (fs.existsSync(candidatePath)) {
      dotenv.config({ path: candidatePath, override: false });
    }
  }
}

function applyShowcaseModel(): void {
  if (process.env.OPENROUTER_API_KEY) {
    process.env.OPENROUTER_MODEL = 'openai/gpt-4o';
  }
  if (process.env.OPENAI_API_KEY || !process.env.OPENROUTER_API_KEY) {
    process.env.OPENAI_MODEL = 'gpt-4o';
  }
}

function readJsonFile<T>(filePath: string): T {
  return JSON.parse(fs.readFileSync(filePath, 'utf8')) as T;
}

function safeNumber(value: number | null | undefined): number {
  return typeof value === 'number' && Number.isFinite(value) ? value : 0;
}

function candidateFitness(payload: ExecutionPayload): number {
  const fullScoreTotal = safeNumber(payload.scores.total);
  const strongPoints = payload.scores.strong_points.length * 2;
  const qualityPenalty = payload.quality_gate.reasons.length * 4;
  const resilience = safeNumber(payload.resilience_debug?.resilience_score);
  const cleanGateBonus = payload.quality_gate.passed ? 10 : 0;
  const designedBonus = payload.scores.would_this_feel_designed_for_them ? 6 : 0;
  const framePresence = payload.story_frame?.frame_name ? 4 : 0;
  return fullScoreTotal + strongPoints + resilience + cleanGateBonus + designedBonus + framePresence - qualityPenalty;
}

function generateCandidateB(candidateA: ExecutionPayload): ExecutionPayload {
  const excludedFrame = candidateA.story_frame?.frame_name || 'Seduction Agent';
  const excludedRetellable = candidateA.retellable_moment?.selector?.chosen_type || '';
  const attempts: ExecutionPayload[] = [];

  for (let attempt = 1; attempt <= 3; attempt += 1) {
    if (fs.existsSync(TEMP_RESULT_PATH)) {
      fs.unlinkSync(TEMP_RESULT_PATH);
    }

    const childEnv = {
      ...process.env,
      REDDOOR_DEMO_STORY_FRAME_HISTORY: excludedFrame,
      REDDOOR_DEMO_RETELLABLE_HISTORY: excludedRetellable,
      OPENROUTER_MODEL: process.env.OPENROUTER_API_KEY ? 'openai/gpt-4o' : process.env.OPENROUTER_MODEL,
      OPENAI_MODEL: 'gpt-4o'
    };

    const child = spawnSync(
      process.execPath,
      [TS_NODE_BIN, '--transpile-only', '--compilerOptions', '{"rootDir":"."}', GENERATE_SCRIPT, '--child', '--model=gpt-4o', `--attempt=${attempt}`],
      {
        cwd: ROOT_DIR,
        env: childEnv,
        encoding: 'utf8',
        maxBuffer: 1024 * 1024 * 20
      }
    );

    if (child.status !== 0) {
      console.warn(`[CompareDemo] Candidate B attempt ${attempt} failed: ${(child.stderr || child.stdout || 'unknown child failure').trim()}`);
      continue;
    }

    if (!fs.existsSync(TEMP_RESULT_PATH)) {
      console.warn(`[CompareDemo] Candidate B attempt ${attempt} produced no payload.`);
      continue;
    }

    const payload = readJsonFile<ExecutionPayload>(TEMP_RESULT_PATH);
    if (payload.story_frame?.frame_name === excludedFrame) {
      console.warn(`[CompareDemo] Candidate B attempt ${attempt} repeated excluded frame ${excludedFrame}; discarding.`);
      continue;
    }

    attempts.push(payload);
  }

  if (attempts.length === 0) {
    throw new Error(`Unable to generate a valid Candidate B with a frame different from ${candidateA.story_frame?.frame_name || 'Candidate A frame'}.`);
  }

  return attempts.sort((left, right) => candidateFitness(right) - candidateFitness(left))[0]!;
}

function buildCandidateDigest(label: string, payload: ExecutionPayload): string {
  return [
    `--- ${label} STORY FRAME ---`,
    JSON.stringify(payload.story_frame, null, 2),
    `--- ${label} RETELLABLE ---`,
    JSON.stringify(payload.retellable_moment, null, 2),
    `--- ${label} TIMELINE ---`,
    JSON.stringify(payload.timeline, null, 2),
    `--- ${label} HOST OUTPUT ---`,
    payload.host_output,
    `--- ${label} PARTNER OUTPUT ---`,
    payload.partner_output,
    `--- ${label} QUALITY GATE ---`,
    JSON.stringify(payload.quality_gate, null, 2),
    `--- ${label} SCORES ---`,
    JSON.stringify(payload.scores, null, 2)
  ].join('\n');
}

async function compareCandidates(candidateA: ExecutionPayload, candidateB: ExecutionPayload): Promise<ComparisonJudgement> {
  applyShowcaseModel();
  const { generateJSON } = require('../src/utils/ai') as typeof import('../src/utils/ai');

  const systemPrompt = `You are REDDoor's showcase evaluator.
Choose the stronger investor-facing demo candidate for the exact same couple.

You are NOT optimizing for prettier prose.
You ARE optimizing for:
- emotional precision
- retellable moment strength
- host authority
- partner mystery and tension
- story frame fit
- real-world executability
- whether the experience feels designed specifically for this couple

Be ruthless.
The winner must feel more memorable, more retellable, and more psychologically sharp.
Return valid JSON only.`;

  const prompt = `COUPLE PROFILE:
${JSON.stringify(candidateA.demo_couple, null, 2)}

Evaluate Candidate A versus Candidate B for the exact same couple.
Candidate B MUST be treated as a genuine alternative, not a revision.

${buildCandidateDigest('CANDIDATE A', candidateA)}

${buildCandidateDigest('CANDIDATE B', candidateB)}

Return JSON using this schema exactly:
{
  "candidate_a_summary": {
    "story_frame": "",
    "retellable_moment": "",
    "strongest_edge": "",
    "principal_risk": ""
  },
  "candidate_b_summary": {
    "story_frame": "",
    "retellable_moment": "",
    "strongest_edge": "",
    "principal_risk": ""
  },
  "criteria": {
    "emotional_precision": { "candidate_a": 0-10, "candidate_b": 0-10, "winner": "A|B|tie", "reason": "" },
    "retellable_moment_strength": { "candidate_a": 0-10, "candidate_b": 0-10, "winner": "A|B|tie", "reason": "" },
    "host_authority": { "candidate_a": 0-10, "candidate_b": 0-10, "winner": "A|B|tie", "reason": "" },
    "partner_mystery_tension": { "candidate_a": 0-10, "candidate_b": 0-10, "winner": "A|B|tie", "reason": "" },
    "story_frame_fit": { "candidate_a": 0-10, "candidate_b": 0-10, "winner": "A|B|tie", "reason": "" },
    "real_world_executability": { "candidate_a": 0-10, "candidate_b": 0-10, "winner": "A|B|tie", "reason": "" },
    "designed_for_them": { "candidate_a": 0-10, "candidate_b": 0-10, "winner": "A|B|tie", "reason": "" }
  },
  "winner": "A|B",
  "winner_analysis": "",
  "emotional_difference": "",
  "investor_memory_reason": "",
  "canonical_reason": ""
}`;

  return generateJSON<ComparisonJudgement>(prompt, systemPrompt);
}

function criterionLabel(key: keyof ComparisonJudgement['criteria']): string {
  switch (key) {
    case 'emotional_precision':
      return 'Emotional Precision';
    case 'retellable_moment_strength':
      return 'Retellable Moment Strength';
    case 'host_authority':
      return 'Host Authority';
    case 'partner_mystery_tension':
      return 'Partner Mystery and Tension';
    case 'story_frame_fit':
      return 'Story Frame Fit';
    case 'real_world_executability':
      return 'Real-World Executability';
    case 'designed_for_them':
      return 'Would This Feel Designed for Them';
  }
}

function renderCandidateSnapshot(label: string, payload: ExecutionPayload, summary: JudgeSummary): string {
  const hostOpening = (payload.host_output.split('---PREP---')[0] ?? payload.host_output).trim();
  const partnerOpening = (payload.partner_output.split('---PREP---')[0] ?? payload.partner_output).trim();

  return [
    `# ${label} Summary`,
    '',
    `- Story frame: ${payload.story_frame?.frame_name || summary.story_frame}`,
    `- Retellable moment: ${payload.retellable_moment?.selector?.chosen_type || summary.retellable_moment}`,
    `- Host role: ${payload.story_frame?.host_role || 'unknown'}`,
    `- Partner role: ${payload.story_frame?.partner_role || 'unknown'}`,
    `- Strongest edge: ${summary.strongest_edge}`,
    `- Principal risk: ${summary.principal_risk}`,
    `- Timeline type: ${payload.timeline?.timeline_type || 'unknown'}`,
    `- Retellable protection: ${payload.resilience_debug?.retellable_protected ?? 'n/a'}`,
    '',
    '**Host Opening**',
    '',
    hostOpening,
    '',
    '**Partner Opening**',
    '',
    partnerOpening,
    ''
  ].join('\n');
}

function renderWinnerAnalysis(judgement: ComparisonJudgement): string {
  const criteriaLines = Object.entries(judgement.criteria).map(([key, value]) => {
    const criterion = key as keyof ComparisonJudgement['criteria'];
    return `- ${criterionLabel(criterion)}: A ${value.candidate_a} / B ${value.candidate_b} -> ${value.winner}. ${value.reason}`;
  });

  return [
    '# Winner Analysis',
    '',
    `**Winner: Candidate ${judgement.winner}**`,
    '',
    judgement.winner_analysis,
    '',
    '**Emotional Difference**',
    '',
    judgement.emotional_difference,
    '',
    '**Why Investors Remember It**',
    '',
    judgement.investor_memory_reason,
    '',
    '**Criterion Breakdown**',
    '',
    ...criteriaLines,
    '',
    '**Canonical Decision**',
    '',
    judgement.canonical_reason,
    ''
  ].join('\n');
}

function renderCanonicalMarkdown(payload: ExecutionPayload): string {
  const phaseNames: Array<[string, any[]]> = [
    ['Pre', payload.timeline?.phases?.pre || []],
    ['Prep', payload.timeline?.phases?.prep || []],
    ['Live', payload.timeline?.phases?.live || []],
    ['Post', payload.timeline?.phases?.post || []]
  ];

  const timelineSections = phaseNames.map(([label, events]) => {
    const lines = events.length > 0
      ? events.map(event => `- ${event.timing} | ${event.type} | ${event.channel}${event.duration ? ` | duration: ${event.duration}` : ''}\n  ${event.content}`).join('\n')
      : '- No events';
    return `## ${label}\n\n${lines}`;
  }).join('\n\n');

  return [
    '# Story Frame',
    '',
    `**${payload.story_frame?.frame_name || 'Unknown frame'}**`,
    '',
    `- Type: ${payload.story_frame?.frame_type || 'unknown'}`,
    `- Host role: ${payload.story_frame?.host_role || 'unknown'}`,
    `- Partner role: ${payload.story_frame?.partner_role || 'unknown'}`,
    `- Permission model: ${payload.story_frame?.permission_model || 'unknown'}`,
    `- Opening hook: ${payload.story_frame?.opening_hook || 'unknown'}`,
    '',
    '# Retellable Moment',
    '',
    `- Selector type: ${payload.retellable_moment?.selector?.chosen_type || 'unknown'}`,
    `- Selector reason: ${payload.retellable_moment?.selector?.reason || 'unknown'}`,
    `- Setup: ${payload.retellable_moment?.mechanics?.setup || 'Unavailable'}`,
    `- Execution: ${payload.retellable_moment?.mechanics?.execution || 'Unavailable'}`,
    `- Reveal: ${payload.retellable_moment?.mechanics?.reveal || 'Unavailable'}`,
    '',
    '# Timeline Summary',
    '',
    `- Timeline type: ${payload.timeline?.timeline_type || 'unknown'}`,
    `- Anticipation score: ${payload.timeline_debug?.anticipation_score ?? 'n/a'}`,
    `- Silence ratio: ${payload.timeline_debug?.silence_ratio ?? 'n/a'}`,
    `- Peak position: ${payload.timeline_debug?.peak_position ?? 'n/a'}`,
    `- Pacing quality: ${payload.timeline_debug?.pacing_quality ?? 'n/a'}`,
    '',
    timelineSections,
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
    `- Model: ${payload.selected_model}`,
    `- Quality gate passed: ${payload.quality_gate.passed ? 'yes' : 'no'}`,
    `- Strong points: ${payload.scores.strong_points.join(' | ') || 'none captured'}`,
    `- Fail reasons: ${payload.scores.fail_reasons.join(' | ') || 'none captured'}`,
    `- Retellable protected: ${payload.resilience_debug?.retellable_protected ?? 'n/a'}`,
    ''
  ].join('\n');
}

function writeCanonicalWinner(payload: ExecutionPayload): void {
  fs.writeFileSync(CANONICAL_JSON_PATH, JSON.stringify(payload, null, 2), 'utf8');
  fs.writeFileSync(CANONICAL_MD_PATH, renderCanonicalMarkdown(payload), 'utf8');
}

function writeComparisonFile(
  candidateA: ExecutionPayload,
  candidateB: ExecutionPayload,
  judgement: ComparisonJudgement
): void {
  const content = [
    renderCandidateSnapshot('Candidate A', candidateA, judgement.candidate_a_summary),
    renderCandidateSnapshot('Candidate B', candidateB, judgement.candidate_b_summary),
    renderWinnerAnalysis(judgement)
  ].join('\n');

  fs.writeFileSync(COMPARISON_MD_PATH, content, 'utf8');
}

function cleanupTempPayload(): void {
  if (fs.existsSync(TEMP_RESULT_PATH)) {
    fs.unlinkSync(TEMP_RESULT_PATH);
  }
}

async function main(): Promise<void> {
  loadExecutionEnv();
  applyShowcaseModel();

  const candidateA = readJsonFile<ExecutionPayload>(CANONICAL_JSON_PATH);
  const candidateB = generateCandidateB(candidateA);
  const judgement = await compareCandidates(candidateA, candidateB);

  writeComparisonFile(candidateA, candidateB, judgement);

  if (judgement.winner === 'B') {
    writeCanonicalWinner(candidateB);
    console.log(`[CompareDemo] Candidate B wins. Canonical demo replaced with ${candidateB.story_frame?.frame_name || 'unknown frame'}.`);
  } else {
    console.log(`[CompareDemo] Candidate A remains canonical with ${candidateA.story_frame?.frame_name || 'unknown frame'}.`);
  }

  cleanupTempPayload();
  console.log(`[CompareDemo] Wrote ${COMPARISON_MD_PATH}`);
}

main().catch(error => {
  cleanupTempPayload();
  console.error('[CompareDemo] Failed:', error instanceof Error ? error.message : error);
  process.exitCode = 1;
});