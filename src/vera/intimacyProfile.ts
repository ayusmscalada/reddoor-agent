import { generateJSON } from '../utils/ai';

export interface IntimacyProfile {
  host_profile: string;
  partner_profile: string;
}

const SYSTEM_PROMPT = `You are Vera's Profiling Engine.
Based on the inputs provided, you must classify each partner into one of the following core archetypes:
Explorer, Performer, Nurturer, or Architect.
Return ONLY these archetype strings for each partner. Output must be strictly JSON.`;

export async function inferProfile(coupleBrief: string): Promise<IntimacyProfile> {
  // Inferring purely from the brief (which contains band level, wishes, historical behavioral hints)
  return generateJSON<IntimacyProfile>(coupleBrief, SYSTEM_PROMPT);
}
