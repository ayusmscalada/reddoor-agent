import OpenAI from 'openai';
import dotenv from 'dotenv';
dotenv.config();

/**
 * AI Provider Configuration
 * ---
 * Set ONE of these in your .env file:
 *
 * Option A — OpenRouter (free/paid models):
 *   OPENROUTER_API_KEY=sk-or-v1-...
 *   OPENROUTER_MODEL=google/gemma-4-31b-it:free   (optional, defaults shown below)
 *
 * Option B — OpenAI direct:
 *   OPENAI_API_KEY=sk-...
 *   OPENAI_MODEL=gpt-4o-mini   (optional, defaults shown below)
 *
 * OpenRouter takes priority if both keys are set.
 */

const openRouterKey = process.env.OPENROUTER_API_KEY;
const openAiKey = process.env.OPENAI_API_KEY;

if (!openRouterKey && !openAiKey) {
  console.warn('[AI] WARNING: No API key found. Set OPENROUTER_API_KEY or OPENAI_API_KEY in your .env file.');
}

const useOpenRouter = !!openRouterKey;

const client = useOpenRouter
  ? new OpenAI({
      baseURL: 'https://openrouter.ai/api/v1',
      apiKey: openRouterKey!,
    })
  : new OpenAI({
      apiKey: openAiKey || 'missing-key',
    });

// Default models (can be overridden via env)
const TEXT_MODEL = useOpenRouter
  ? (process.env.OPENROUTER_MODEL || 'google/gemma-4-31b-it:free')
  : (process.env.OPENAI_MODEL || 'gpt-4o-mini');

const JSON_MODEL = useOpenRouter
  ? (process.env.OPENROUTER_MODEL || 'google/gemma-4-31b-it:free')
  : (process.env.OPENAI_MODEL || 'gpt-4o-mini');

const provider = useOpenRouter ? `OpenRouter (${TEXT_MODEL})` : `OpenAI (${TEXT_MODEL})`;
console.log(`[AI] Provider: ${provider}`);

export async function generateText(
  prompt: string,
  systemContext: string = 'You are Vera, an AI narrative engine.'
): Promise<string> {
  const response = await client.chat.completions.create({
    model: TEXT_MODEL,
    messages: [
      { role: 'system', content: systemContext },
      { role: 'user', content: prompt },
    ],
    temperature: 0.7,
  });

  return response.choices[0]?.message?.content || '';
}

export async function generateJSON<T>(
  prompt: string,
  systemContext: string = 'You are Vera, a structured data generator. Output ONLY valid JSON.'
): Promise<T> {
  // Append a JSON reminder to both system and user prompt for models that need nudging
  const jsonSystemContext = `${systemContext}\n\nIMPORTANT: You MUST return valid JSON only. No markdown, no explanation, no code fences.`;
  const jsonPrompt = `${prompt}\n\nRemember: respond with valid JSON only.`;

  const response = await client.chat.completions.create({
    model: JSON_MODEL,
    // response_format JSON mode is only supported on OpenAI models — skip for OpenRouter free models
    ...(useOpenRouter ? {} : { response_format: { type: 'json_object' as const } }),
    messages: [
      { role: 'system', content: jsonSystemContext },
      { role: 'user', content: jsonPrompt },
    ],
    temperature: 0.2,
  });

  const content = response.choices[0]?.message?.content || '{}';

  // Strip any accidental markdown code fences that free models sometimes add
  const cleaned = content.replace(/^```(?:json)?\s*/i, '').replace(/\s*```\s*$/i, '').trim();

  try {
    return JSON.parse(cleaned) as T;
  } catch {
    console.error('[AI] Failed to parse JSON. Raw output:\n', content);
    throw new Error('AI returned malformed JSON');
  }
}
