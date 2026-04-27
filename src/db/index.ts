import { createClient } from '@supabase/supabase-js';
import dotenv from 'dotenv';
dotenv.config();

const supabaseUrl = process.env.SUPABASE_URL || 'https://placeholder.supabase.co';
const supabaseKey = process.env.SUPABASE_SERVICE_KEY || 'placeholder_key';

export const supabase = createClient(supabaseUrl, supabaseKey);

export interface CoupleData {
  coupleId: string;
  hostName: string;
  partnerName: string;
  bandLevel: number;
  wishes: string[];
  relationshipLengthYears?: number;
  hostGender?: string;
  partnerGender?: string;
  hostBandLevel?: number;
  partnerBandLevel?: number;
  hostTraits?: string[];
  partnerTraits?: string[];
  gapFocus?: string;
}


async function persistExperienceSignals(
  coupleId: string,
  experienceId: string | null,
  storyFrame?: string,
  retellableType?: string
): Promise<void> {
  if (supabaseUrl === 'https://placeholder.supabase.co') {
    return;
  }

  const writes: Promise<void>[] = [];

  if (storyFrame) {
    writes.push((async () => {
      const payload: Record<string, string> = {
        couple_id: coupleId,
        frame_name: storyFrame
      };
      if (experienceId) {
        payload.experience_id = experienceId;
      }

      const { error } = await supabase.from('story_frame_history').insert(payload);
      if (error) {
        throw error;
      }
    })());
  }

  if (retellableType) {
    writes.push((async () => {
      const payload: Record<string, string> = {
        couple_id: coupleId,
        retellable_type: retellableType
      };
      if (experienceId) {
        payload.experience_id = experienceId;
      }

      const { error } = await supabase.from('retellable_history').insert(payload);
      if (error) {
        throw error;
      }
    })());
  }

  const results = await Promise.allSettled(writes);
  for (const result of results) {
    if (result.status === 'rejected') {
      console.warn('Experience history persistence skipped:', result.reason);
    }
  }
}

// Pass 1 helper
export async function getCoupleData(coupleId: string): Promise<CoupleData> {
  // Try to load from Supabase if we have a real setup, otherwise return mock
  try {
    if (supabaseUrl !== 'https://placeholder.supabase.co') {
      const { data, error } = await supabase
        .from('couples')
        .select(`
          id,
          host:users!host_id(email, band_level, id),
          partner:users!partner_id(email, id)
        `)
        .eq('id', coupleId)
        .single();
      
      if (!error && data) {
         // fetch wishes
         const { data: wishes } = await supabase.from('wishes').select('wish_text').in('user_id', [(data.host as any).id, (data.partner as any).id]);
         return {
           coupleId,
           hostName: (data.host as any).email, 
           partnerName: (data.partner as any).email,
           bandLevel: (data.host as any).band_level,
           wishes: wishes ? wishes.map((w: any) => w.wish_text) : []
         };
      }
    }
  } catch(e) {
    console.warn("Using mock couple data due to DB error or missing config.");
  }

  // Fallback / Hardcoded Mock Data for Test Harness
  switch(coupleId) {
    case 'case1_balanced':
      return { coupleId, hostName: 'Alice', partnerName: 'Bob', bandLevel: 2, wishes: ['A calm romantic evening', 'Quality time with wine'] };
    case 'case2_desire_gap':
      return { coupleId, hostName: 'Charlie', partnerName: 'Diana', bandLevel: 3, wishes: ['High physical intensity, thrill', 'Deep emotional vulnerability, slow intimacy'] };
    case 'case3_low_band_partner':
      return { coupleId, hostName: 'Eve', partnerName: 'Frank', bandLevel: 1, wishes: ['Something wild and intense (Host 7)', 'Just a quiet walk, feeling shy (Partner 3)'] };
    case 'case4_high_novelty':
      return { coupleId, hostName: 'Grace', partnerName: 'Hank', bandLevel: 3, wishes: ['Push our boundaries completely', 'Something we have literally never tried'] };
    case 'case5_long_term':
      return { coupleId, hostName: 'Ivy', partnerName: 'Jack', bandLevel: 2, wishes: ['Reignite the spark from 12 years ago', 'Break the routine of the kids and work'] };
    case 'demo_physical_emotional_gap':
      return {
        coupleId,
        hostName: 'Adrian',
        partnerName: 'Elena',
        bandLevel: 5,
        relationshipLengthYears: 3,
        hostGender: 'Male',
        partnerGender: 'Female',
        hostBandLevel: 7,
        partnerBandLevel: 5,
        hostTraits: [
          'Confident but emotionally inconsistent',
          'Wants stronger physical intensity',
          'Likes control, novelty, anticipation'
        ],
        partnerTraits: [
          'Emotionally deep but slower to trust',
          'Wants emotional certainty before escalation',
          'Likes mystery, attention, subtle gestures'
        ],
        gapFocus: 'Physical intensity versus emotional certainty gap',
        wishes: [
          'Host wants stronger physical intensity, more control, novelty, and anticipation after three years together',
          'Partner wants emotional certainty before escalation, mystery, attention, and subtle gestures after three years together'
        ]
      };
    default:
      return {
        coupleId,
        hostName: 'DefaultHost',
        partnerName: 'DefaultPartner',
        bandLevel: 2,
        wishes: ['want something spontaneous', 'loves a good surprise at dinner']
      };
  }
}


export async function saveExperience(data: {
  coupleId: string;
  hostLetter: string;
  partnerLetter: string;
  storyFrame?: string;
  retellableType?: string;
}) {
  if (supabaseUrl !== 'https://placeholder.supabase.co') {
    const { data: result, error } = await supabase
      .from('experiences')
      .insert({
        couple_id: data.coupleId,
        host_letter: data.hostLetter,
        partner_letter: data.partnerLetter,
        status: 'generated'
      })
      .select()
      .single();
      
    if (error || !result) {
      console.error("Error saving experience:", error);
      return {
        id: 'mock-exp-local-fallback',
        ...data,
        status: 'generated'
      };
    }

    await persistExperienceSignals(data.coupleId, (result as { id?: string } | null)?.id ?? null, data.storyFrame, data.retellableType);
    return result;
  }
  
  // mock
  return {
    id: 'mock-exp-123',
    ...data,
    status: 'generated'
  };
}
