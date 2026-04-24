import { generateJSON } from './ai';

export interface ScoreOutput {
  personalization: number;
  emotional_depth: number;
  novelty: number;
  coherence: number;
  desire_building: number;
  retellable_alignment: number;
  emotional_precision: number;   // specificity vs abstraction
  voice_authority: number;       // host control / partner pull
  tension_density: number;       // unresolved elements + curiosity triggers
  total: number;
  fail_reasons: string[];
  strong_points: string[];
  would_this_feel_designed_for_them: boolean;
  human_rating?: number;
}

const SCORING_PROMPT = `You are evaluating the quality of an AI-generated relationship experience.

Score STRICTLY using these definitions:

Personalization:
0-3 = generic, could apply to anyone
4-6 = some personalization, still templated
7-8 = clearly tailored to this couple
9-10 = deeply specific, references unique dynamics

Emotional Depth:
0-3 = surface level
4-6 = some emotional framing
7-8 = meaningful emotional progression
9-10 = deeply resonant, psychologically accurate

Desire Building:
0-3 = no tension or attraction
4-6 = mild interest
7-8 = clear tension and anticipation
9-10 = strong pull, creates real anticipation

Coherence:
0-3 = confusing / broken
4-6 = mostly logical
7-8 = smooth flow
9-10 = seamless narrative

Novelty:
0-3 = cliché
4-6 = somewhat interesting
7-8 = fresh
9-10 = surprising and memorable

Retellable Alignment (Crucial!):
0-3 = Missing peak moment, vague progression
4-6 = Has a climax, but feels inserted or disconnected from the WHY
7-8 = Strong climax that naturally pays off the gap
9-10 = Unforgettable, structurally flawless spike

Emotional Precision:
0-3 = Full of abstractions ("deepen connection", "special moment")
4-6 = Some real observations, still generic in places
7-8 = Mostly specific, behaviors observable, couple-aware
9-10 = Zero abstraction — every line maps to a concrete behavior or observed truth

Voice Authority:
0-3 = Host explains himself, partner receives guidance
4-6 = Mostly correct tone, occasional slip into narration
7-8 = Host controls, partner is pulled not pushed
9-10 = Host sounds like he always knew this would happen. Partner is slightly off-balance in the best way.

Tension Density:
0-3 = No unresolved elements, no curiosity triggers, fully explained
4-6 = One or two gaps, but mostly resolved within the letter
7-8 = Each phase leaves something hanging — the reader leans in
9-10 = Irresistible forward pull throughout. Nothing over-explained.

Be critical. Most outputs should NOT exceed 8.

You must also include "fail_reasons" (array of strings if logic/emotion broke), "strong_points" (array of strings), and "would_this_feel_designed_for_them" (boolean).
Return strictly as JSON.`;

export async function scoreExperience(hostLetter: string, partnerLetter: string, gapContext: any, whyContext: any): Promise<ScoreOutput> {
  const prompt = `--- GAP INTELLIGENCE ---
${JSON.stringify(gapContext)}

--- WHY LAYER ---
${JSON.stringify(whyContext)}

--- HOST LETTER ---
${hostLetter}

--- PARTNER LETTER ---
${partnerLetter}

Analyze the outputs and provide objective scores 0-10 for each dimension along with your critical points and the binary flag.`;

  const scores = await generateJSON<any>(prompt, SCORING_PROMPT);

  // Apply weighted calculation
  // Retellable Alignment remains single heaviest (0.25)
  // Writing quality trio (precision + voice + tension) totals 0.30
  const weightedTotal =
    (scores.personalization * 0.10) +
    (scores.emotional_depth * 0.10) +
    (scores.desire_building * 0.10) +
    (scores.coherence * 0.05) +
    (scores.novelty * 0.10) +
    (scores.retellable_alignment * 0.25) +
    (scores.emotional_precision * 0.10) +
    (scores.voice_authority * 0.10) +
    (scores.tension_density * 0.10);

  return {
    personalization: scores.personalization,
    emotional_depth: scores.emotional_depth,
    novelty: scores.novelty,
    coherence: scores.coherence,
    desire_building: scores.desire_building,
    retellable_alignment: scores.retellable_alignment,
    emotional_precision: scores.emotional_precision ?? 0,
    voice_authority: scores.voice_authority ?? 0,
    tension_density: scores.tension_density ?? 0,
    total: parseFloat(weightedTotal.toFixed(2)),
    fail_reasons: scores.fail_reasons || [],
    strong_points: scores.strong_points || [],
    would_this_feel_designed_for_them: !!scores.would_this_feel_designed_for_them
  };
}

