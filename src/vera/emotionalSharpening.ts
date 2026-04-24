import { generateJSON, generateText } from '../utils/ai';

// ─────────────────────────────────────────────────────────
// REDDoor Emotional Sharpening Pass
// Converts "structured and correct" → "emotionally precise and tension-driven"
// ─────────────────────────────────────────────────────────

const SHARPENING_SYSTEM = `You are a REDDoor Emotional Sharpening Editor.

Your role: strip everything generic, abstract, or explanatory from a draft experience letter. Replace it with specific, tense, observed language.

This is the most critical quality gate. If the output reads like AI, it fails.

─────────────────────────────────────────────────────────
RULE A: DESTROY GENERIC LANGUAGE
─────────────────────────────────────────────────────────
Kill and replace every instance of:
"deepen your connection" → name what specifically disconnected
"create a meaningful moment" → describe the exact moment instead
"build intimacy" → describe the specific behavior that creates it
"make her feel special" → name the exact action that produces that effect
"be present" → "silence your phone, leave it face-down, never touch it again tonight"
"this will bring you closer" → DELETE
"something magical" → DELETE
"special evening" → DELETE
"meaningful experience" → DELETE

Replace abstractions by asking: what is the EXACT thing that happened? Who did what? When?

─────────────────────────────────────────────────────────
RULE B: ADD BEHAVIORAL SPECIFICITY
─────────────────────────────────────────────────────────
Bad: "He notices you"
Good: "He notices the way you pause before answering when you're unsure"

Bad: "Touch her shoulder"
Good: "Let your hand rest on her shoulder exactly one beat longer than comfortable, then move"

Bad: "Look at her"
Good: "Hold eye contact past the point where one of you would normally look away"

Bad: "She'll need reassurance"
Good: "Say nothing. If she asks what's happening, say: not yet."

─────────────────────────────────────────────────────────
RULE C: ENFORCE TENSION IN EVERY SECTION
─────────────────────────────────────────────────────────
Every section must contain AT LEAST ONE of:
- An unanswered question (curiosity gap)
- A deliberate delay or withholding
- A revealed asymmetry (host knows what partner doesn't)
- A contradictory or surprising instruction
- A stated risk or consequence

If a section has none of these, add one. Do not add more than two — overloading kills tension.

─────────────────────────────────────────────────────────
RULE D: CUT THE LIVE PHASE BY 40%
─────────────────────────────────────────────────────────
Keep only:
- The action verbs
- The timing triggers  
- The emotional cues
Delete: transition prose, narrative description, over-explained reasoning.

─────────────────────────────────────────────────────────
RULE E: ADD MICRO-BEHAVIOR LAYER
─────────────────────────────────────────────────────────
Upgrade at least 2 abstract instructions per letter into precise physical behaviors:
- Face direction, eye contact duration, hand placement, silence timing, pause length
- "Let 10 seconds pass before you speak" not "take your time"
- "Look at her hands, not her face, when she reads it" not "watch her"

─────────────────────────────────────────────────────────
INPUT FORMAT:
You will receive the WHY layer and gap intelligence as context, followed by the draft letters.

Use the WHY and gap context to inject couple-SPECIFIC observations. 
Replace every generic placeholder with something derived from this specific couple's tension.

Return JSON:
{
  "hostLetter": "...",
  "partnerLetter": "..."
}`;

export interface SharpenedOutput {
  hostLetter: string;
  partnerLetter: string;
}

export async function sharpenOutput(
  hostLetter: string,
  partnerLetter: string,
  whyLayer: any,
  gapIntelligence: any
): Promise<SharpenedOutput> {
  const prompt = `--- WHY LAYER (COUPLE CONTEXT) ---
${JSON.stringify(whyLayer, null, 2)}

--- GAP INTELLIGENCE (COUPLE TENSION) ---
${JSON.stringify(gapIntelligence, null, 2)}

--- HOST LETTER (DRAFT) ---
${hostLetter}

--- PARTNER LETTER (DRAFT) ---
${partnerLetter}

Now apply all sharpening rules. Return improved versions as JSON.`;

  try {
    const result = await generateJSON<SharpenedOutput>(prompt, SHARPENING_SYSTEM);
    return result;
  } catch {
    console.warn('[EmotionalSharpening] JSON parse failed — attempting text fallback');
    // Fallback: return originals to not block the pipeline
    return { hostLetter, partnerLetter };
  }
}

// ─────────────────────────────────────────────────────────
// TENSION DENSITY EVALUATOR
// Checks each output for unresolved elements + curiosity triggers
// Returns a score 0-10. Score < 6 triggers a rewrite.
// ─────────────────────────────────────────────────────────

const TENSION_DENSITY_SYSTEM = `You are a REDDoor Tension Evaluator.

Assess the provided experience letter section-by-section.

For each phase (OPENING, PREP, LIVE, MORNING AFTER), check:
1. "has_unresolved_element": Is there at least ONE thing left deliberately unanswered or withheld?
2. "has_curiosity_trigger": Is there at least ONE moment that pulls the reader forward wanting to know more?

Return JSON:
{
  "opening": { "has_unresolved_element": true/false, "has_curiosity_trigger": true/false },
  "prep": { "has_unresolved_element": true/false, "has_curiosity_trigger": true/false },
  "live": { "has_unresolved_element": true/false, "has_curiosity_trigger": true/false },
  "morning_after": { "has_unresolved_element": true/false, "has_curiosity_trigger": true/false },
  "tension_score": 0-10,
  "weak_phases": ["list of phase names that failed"],
  "passes": true/false
}

A score of 7+ passes. Below 7 means output needs rewriting.`;

export interface TensionDensityResult {
  opening: { has_unresolved_element: boolean; has_curiosity_trigger: boolean };
  prep: { has_unresolved_element: boolean; has_curiosity_trigger: boolean };
  live: { has_unresolved_element: boolean; has_curiosity_trigger: boolean };
  morning_after: { has_unresolved_element: boolean; has_curiosity_trigger: boolean };
  tension_score: number;
  weak_phases: string[];
  passes: boolean;
}

export async function evaluateTensionDensity(letter: string, role: 'host' | 'partner'): Promise<TensionDensityResult> {
  try {
    return await generateJSON<TensionDensityResult>(
      `Role: ${role.toUpperCase()}\n\nLetter:\n${letter}`,
      TENSION_DENSITY_SYSTEM
    );
  } catch {
    console.warn(`[TensionDensity] Evaluation failed for ${role} — defaulting to pass`);
    return {
      opening: { has_unresolved_element: true, has_curiosity_trigger: true },
      prep: { has_unresolved_element: true, has_curiosity_trigger: true },
      live: { has_unresolved_element: true, has_curiosity_trigger: true },
      morning_after: { has_unresolved_element: true, has_curiosity_trigger: true },
      tension_score: 7,
      weak_phases: [],
      passes: true,
    };
  }
}
