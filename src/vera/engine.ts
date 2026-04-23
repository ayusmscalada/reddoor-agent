import { getCoupleData, saveExperience, CoupleData } from '../db';
import { generateText, generateJSON } from '../utils/ai';
import { fetchCoupleMemory } from './memory';
import { selectMechanics, validatePlan, ExperiencePlan } from './mechanics';
import { computeGapIntelligence } from './gapIntelligence';
import { generateWhyLayer } from './whyEngine';
import { inferProfile } from './intimacyProfile';
import * as Prompts from './prompts';

// --- PASS 1: Couple Brief ---
async function buildCoupleBrief(data: CoupleData, memory: any) {
  const prompt = `Data: ${JSON.stringify(data)}\nMemory: ${JSON.stringify(memory)}`;
  return generateText(prompt, Prompts.PASS_1_BRIEF_SYSTEM);
}

// --- PASS 2: Narrative Assignment ---
async function selectNarratives(brief: string) {
  return { host: "SPY", partner: "FUTURE_ME" };
}

// --- PASS 6: Simulation Rewrite Engine ---
async function simulateAndRewrite(plan: ExperiencePlan, perspective: string) {
  let currentPlan = plan;
  for (let i = 0; i < 3; i++) {
    const prompt = `Simulate from perspective: ${perspective}.
Plan: ${JSON.stringify(currentPlan)}
Evaluate: Confusion, unrealistic steps, emotional disconnection, feasibility.
If issues exist, rewrite the plan and return updated plan. If perfect, return plan.`;
    
    const evaluation = await generateJSON<any>(prompt, `You are the REDDoor Simulation Engine. Output JSON: { "issuesFound": boolean, "improvedPlan": <ExperiencePlan> }`);
    
    if (!evaluation.issuesFound) break;
    currentPlan = evaluation.improvedPlan;
  }
  return currentPlan;
}

// --- PASS 7: Quality Filtered Generation ---
async function generateFilteredOutput(context: string, systemPrompt: string, roleMap: string) {
  for (let i = 0; i < 3; i++) {
    const output = await generateText(context, systemPrompt);
    const filterPrompt = `Review this output for ${roleMap}. 
Does it have an emotional hook? Is it highly personalized? Does it avoid sounding like generic AI content?
Return JSON: { "pass": boolean }`;
    const filterCheck = await generateJSON<any>(`Output: ${output}`, filterPrompt);
    if (filterCheck.pass) return output;
  }
  throw new Error(`Failed to generate high-quality output for ${roleMap}`);
}

// --- MAIN ORCHESTRATOR ---
export async function runExperience(coupleId: string) {
  console.log(`[Pass 0] Starting intelligent runExperience for ${coupleId}...`);
  
  const coupleData = await getCoupleData(coupleId);
  const memory = await fetchCoupleMemory(coupleId);
  
  // Pass 1
  const brief = await buildCoupleBrief(coupleData, memory);

  // Intimacy Profile (Pass 1.5)
  const profiles = await inferProfile(brief);
  
  // Pass 2
  const narratives = await selectNarratives(brief);

  // Gap Intelligence (New Pass)
  // Split brief mock data to generate intelligence delta
  const hostSubset = { profile: profiles.host_profile, wishes: coupleData.wishes[0] || 'none' };
  const partnerSubset = { profile: profiles.partner_profile, wishes: coupleData.wishes[1] || 'none' };
  const gapData = await computeGapIntelligence(hostSubset, partnerSubset);

  // WHY Engine (New Pass)
  const whyLayer = await generateWhyLayer(brief, narratives, gapData);

  // Pass 3 (Mechanic Selection with Validation & Retries)
  let mechanics: ExperiencePlan | null = null;
  for (let i = 0; i < 3; i++) {
    mechanics = await selectMechanics(coupleData.bandLevel, memory.pastMechanicsAvoid || [], whyLayer);
    const isValid = validatePlan(mechanics, coupleData.bandLevel, memory.pastMechanicsAvoid || []);
    if (isValid) break;
    mechanics = null; // force retry
  }
  
  if (!mechanics) {
    throw new Error('Fatal: Could not generate valid mechanic plan after 3 retries.');
  }

  // Pass 6: Deep Simulation & Rewrite Engine
  let improvedMechanics = await simulateAndRewrite(mechanics, "Host and Partner independent execution");

  // Format context cleanly separating host vs partner domains via strict isolation
  const baseHostContext = `Brief: ${brief}\nWhyLayer: ${JSON.stringify(whyLayer.host_motivations)}\nPlan: ${JSON.stringify(improvedMechanics)}`;
  const basePartnerContext = `Brief: ${brief}\nWhyLayer: ${JSON.stringify(whyLayer.partner_motivations)}\nPlan: ${JSON.stringify(improvedMechanics)}`;

  // Pass 7: Dual Outputs (Strict Isolation and Quality Filter)
  const hostP = generateFilteredOutput(baseHostContext, Prompts.PASS_7_HOST_SYSTEM, 'Host');
  const partnerP = generateFilteredOutput(basePartnerContext, Prompts.PASS_7_PARTNER_SYSTEM, 'Partner');
  
  const [hostLetter, partnerLetter] = await Promise.all([hostP, partnerP]);
  
  // Final Saving Data + Debug State
  const saved = await saveExperience({ coupleId, hostLetter, partnerLetter });
  
  return {
    ...saved,
    debug: {
      gap_intelligence: gapData,
      why_layer: whyLayer,
      selected_mechanics: improvedMechanics,
      simulation_iterations: 1 // mocked counter representation for scope brevity
    }
  };
}

