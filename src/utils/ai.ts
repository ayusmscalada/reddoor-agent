import OpenAI from 'openai';
import dotenv from 'dotenv';
dotenv.config();

const openai = new OpenAI({
  baseURL: "https://openrouter.ai/api/v1",
  apiKey: process.env.OPENROUTER_API_KEY || 'missing-key',
});

const isMock = false;

export async function generateText(prompt: string, systemContext: string = "You are Vera, an AI narrative engine."): Promise<string> {
  if (isMock) {
    console.warn("Using mock OpenAI response.");
    return `[Mock AI Response for: ${prompt.substring(0, 50)}...]`;
  }
  
  const response = await openai.chat.completions.create({
    model: 'openai/gpt-4o-mini',
    messages: [
      { role: 'system', content: systemContext },
      { role: 'user', content: prompt }
    ],
    temperature: 0.7,
  });

  return response.choices[0]?.message?.content || '';
}

export async function generateJSON<T>(prompt: string, systemContext: string = "You are Vera, a structured data generator. Output ONLY JSON."): Promise<T> {
  if (isMock) {
    console.warn("Using mock JSON response.");
    return {} as T;
  }

  const response = await openai.chat.completions.create({
    model: 'openai/gpt-4o-2024-08-06',
    response_format: { type: "json_object" },
    messages: [
      { role: 'system', content: systemContext },
      { role: 'user', content: prompt }
    ],
    temperature: 0.2, // low temp for logic/data
  });

  try {
    const content = response.choices[0]?.message?.content || '{}';
    return JSON.parse(content) as T;
  } catch (error) {
    console.error("Failed to parse JSON output", error);
    throw new Error("AI returned malformed JSON");
  }
}
