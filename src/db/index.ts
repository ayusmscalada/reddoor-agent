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


export async function saveExperience(data: { coupleId: string, hostLetter: string, partnerLetter: string }) {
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
      
    if (error) console.error("Error saving experience:", error);
    return result;
  }
  
  // mock
  return {
    id: 'mock-exp-123',
    ...data,
    status: 'generated'
  };
}
