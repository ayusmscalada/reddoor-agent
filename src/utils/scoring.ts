import { generateJSON } from './ai';

export interface ScoreOutput {
  personalization: number;
  emotional_depth: number;
  novelty: number;
  coherence: number;
  desire_building: number;
  total: number;
  fail_reasons: string[];
  strong_points: string[];
  would_this_feel_designed_for_them: boolean;
  human_rating?: number; // Intended for manual review injection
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
  const weightedTotal = 
    (scores.personalization * 0.25) +
    (scores.emotional_depth * 0.25) +
    (scores.desire_building * 0.25) +
    (scores.coherence * 0.15) +
    (scores.novelty * 0.10);

  return {
    personalization: scores.personalization,
    emotional_depth: scores.emotional_depth,
    novelty: scores.novelty,
    coherence: scores.coherence,
    desire_building: scores.desire_building,
    total: parseFloat(weightedTotal.toFixed(2)),
    fail_reasons: scores.fail_reasons || [],
    strong_points: scores.strong_points || [],
    would_this_feel_designed_for_them: !!scores.would_this_feel_designed_for_them
  };
}

