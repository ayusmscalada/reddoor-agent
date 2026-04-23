import { supabase } from '../db';

export interface MemoryContext {
  onboardingWishes: string[];
  pastMechanicsAvoid: string[];
  skipsAndFriction: string[];
  intimacyProfileConfidence: number;
}

export async function fetchCoupleMemory(coupleId: string): Promise<MemoryContext> {
  // Layer 1: Explicit (Wishes)
  let onboardingWishes: string[] = [];
  try {
    const { data: couple } = await supabase.from('couples').select('host_id, partner_id').eq('id', coupleId).single();
    if (couple) {
      const { data: wishes } = await supabase.from('wishes').select('wish_text').in('user_id', [couple.host_id, couple.partner_id]);
      if (wishes) onboardingWishes = wishes.map((w: any) => w.wish_text);
    }
  } catch (e) {
    // Ignore db err in mock mode
  }

  // Layer 3: Experience (Past Mechanics)
  let pastMechanicsAvoid: string[] = [];
  try {
    const { data: history } = await supabase.from('mechanic_history').select('mechanic_id').eq('couple_id', coupleId);
    if (history) pastMechanicsAvoid = history.map((m: any) => m.mechanic_id);
  } catch (e) {
    // Expected to fail in minimal MVP db schema since mechanic_history wasn't built
    console.log("Memory: Mechanic history table absent or empty, skipping history check.");
  }

  // Mock implementation for behavioral memory for MVP
  const skipsAndFriction = ['Do not make it too physically exhausting (Partner skips long walks)'];
  const intimacyProfileConfidence = 0.7;

  return {
    onboardingWishes,
    pastMechanicsAvoid,
    skipsAndFriction,
    intimacyProfileConfidence
  };
}
