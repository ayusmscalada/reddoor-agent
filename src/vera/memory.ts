import { supabase } from '../db';

export interface MemoryContext {
  onboardingWishes: string[];
  pastMechanicsAvoid: string[];
  storyFrameHistory: string[];
  retellableHistory: string[];
  skipsAndFriction: string[];
  intimacyProfileConfidence: number;
}

function parseEnvHistory(name: string): string[] {
  return (process.env[name] ?? '')
    .split('|')
    .map(item => item.trim())
    .filter((item): item is string => item.length > 0);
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

  let storyFrameHistory: string[] = [];
  try {
    const { data: history } = await supabase
      .from('story_frame_history')
      .select('frame_name')
      .eq('couple_id', coupleId)
      .order('created_at', { ascending: false })
      .limit(6);
    if (history) {
      storyFrameHistory = history
        .map((entry: any) => entry.frame_name)
        .filter((frameName: string | null | undefined): frameName is string => Boolean(frameName));
    }
  } catch (e) {
    console.log('Memory: Story frame history unavailable, skipping frame novelty check.');
  }

  if (coupleId === 'demo_physical_emotional_gap') {
    const demoFrameHistory = parseEnvHistory('REDDOOR_DEMO_STORY_FRAME_HISTORY');
    if (demoFrameHistory.length > 0) {
      storyFrameHistory = [...demoFrameHistory, ...storyFrameHistory]
        .filter((frameName, index, all) => all.indexOf(frameName) === index)
        .slice(0, 6);
    }
  }

  let retellableHistory: string[] = [];
  try {
    const { data: history } = await supabase
      .from('retellable_history')
      .select('retellable_type')
      .eq('couple_id', coupleId)
      .order('created_at', { ascending: false })
      .limit(6);
    if (history) {
      retellableHistory = history
        .map((entry: any) => entry.retellable_type)
        .filter((retellableType: string | null | undefined): retellableType is string => Boolean(retellableType));
    }
  } catch (e) {
    console.log('Memory: Retellable history unavailable, skipping retellable novelty check.');
  }

  if (coupleId === 'demo_physical_emotional_gap') {
    const demoRetellableHistory = parseEnvHistory('REDDOOR_DEMO_RETELLABLE_HISTORY');
    if (demoRetellableHistory.length > 0) {
      retellableHistory = [...demoRetellableHistory, ...retellableHistory]
        .filter((retellableType, index, all) => all.indexOf(retellableType) === index)
        .slice(0, 6);
    }
  }

  // Mock implementation for behavioral memory for MVP
  const skipsAndFriction = ['Do not make it too physically exhausting (Partner skips long walks)'];
  const intimacyProfileConfidence = 0.7;

  return {
    onboardingWishes,
    pastMechanicsAvoid,
    storyFrameHistory,
    retellableHistory,
    skipsAndFriction,
    intimacyProfileConfidence
  };
}
