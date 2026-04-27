import { GapIntelligence } from './gapIntelligence';
import { IntimacyProfile } from './intimacyProfile';
import { StoryFrameSelection } from './storyFrameEngine';
import { WhyLayer } from './whyEngine';

export type RetellableTemplateType = 'artifact' | 'interrupt' | 'location_shift' | 'third_party' | 'reveal' | 'delay' | 'choice' | 'timing_twist' | 'already_there';

export interface RetellableTemplate {
  type: RetellableTemplateType;
  description: string;
  driver: string;
}

const TEMPLATES: Record<RetellableTemplateType, RetellableTemplate> = {
  artifact: {
    type: 'artifact',
    description: 'An object is introduced early with no context, and its meaning is revealed at the climax.',
    driver: 'anticipation'
  },
  interrupt: {
    type: 'interrupt',
    description: 'The expected flow of the evening is abruptly and safely interrupted by an unexpected directive.',
    driver: 'asymmetry'
  },
  location_shift: {
    type: 'location_shift',
    description: 'A sudden, unexplained move to a completely different physical environment.',
    driver: 'attention'
  },
  third_party: {
    type: 'third_party',
    description: 'A stranger (bartender, waiter, driver) delivers the instruction or the artifact instead of the host.',
    driver: 'asymmetry'
  },
  reveal: {
    type: 'reveal',
    description: 'A truth or hidden mechanic that has been present all night is suddenly laid bare.',
    driver: 'attention'
  },
  delay: {
    type: 'delay',
    description: 'The expected climax is artificially paused. A strict silence or waiting period is enforced.',
    driver: 'delay'
  },
  choice: {
    type: 'choice',
    description: 'The partner is given an illusion of choice, or a real choice, that radically alters the next 10 minutes.',
    driver: 'choice'
  },
  timing_twist: {
    type: 'timing_twist',
    description: 'The experience starts or ends at a completely unexpected time (e.g., 5 AM instead of 8 PM).',
    driver: 'anticipation'
  },
  already_there: {
    type: 'already_there',
    description: 'A realization that the host had been preparing this exact moment in plain sight for days.',
    driver: 'asymmetry'
  }
};

export interface RetellableSelection {
  chosen_type: RetellableTemplateType;
  reason: string;
  matched_gap: string;
  matched_profile: string;
  matched_story_frame?: string;
  template: RetellableTemplate;
}

const STORY_FRAME_RETELLABLE_BOOSTS: Record<StoryFrameSelection['frame_name'], Partial<Record<RetellableTemplateType, number>>> = {
  'Seduction Agent': { interrupt: 4, third_party: 3, choice: 3, timing_twist: 2 },
  'Secret Admirer': { artifact: 4, reveal: 3, already_there: 2, delay: 2 },
  'Top Secret': { delay: 4, artifact: 3, reveal: 2, already_there: 2 },
  'Amnesia': { reveal: 3, already_there: 3, location_shift: 2, timing_twist: 2 },
  'Forbidden Stranger': { choice: 3, location_shift: 3, interrupt: 2, third_party: 2 },
  'Masseuse': { delay: 3, artifact: 2, reveal: 2 },
  'Hidden Invitation': { artifact: 3, reveal: 3, delay: 2 },
  'Shopping List': { artifact: 3, already_there: 3, delay: 2 },
  'Anonymous Note': { artifact: 4, delay: 3, reveal: 2 },
  'Stranger at the Bar': { third_party: 4, interrupt: 3, choice: 2, location_shift: 2 },
  'Controlled Delay': { delay: 5, timing_twist: 2, reveal: 2 },
  'The Wrong Room': { location_shift: 4, interrupt: 3, reveal: 2 },
  'Private Auction': { third_party: 4, choice: 3, reveal: 2 },
  'Last Message Before Midnight': { timing_twist: 4, delay: 3, artifact: 2 }
};

export function selectRetellableMoment(
  gapIntelligence: GapIntelligence,
  profile: IntimacyProfile,
  bandLevel: number,
  pastHistory: string[],
  isLongTerm: boolean = false,
  storyFrame?: StoryFrameSelection
): RetellableSelection {

  const scores: Record<RetellableTemplateType, number> = {
    artifact: 0, interrupt: 0, location_shift: 0, third_party: 0, reveal: 0,
    delay: 0, choice: 0, timing_twist: 0, already_there: 0
  };

  const hiddenTension = typeof gapIntelligence.hidden_tension === 'string'
    ? gapIntelligence.hidden_tension
    : JSON.stringify(gapIntelligence.hidden_tension ?? '');
  const emotionalGap = typeof gapIntelligence.emotional_gap === 'string'
    ? gapIntelligence.emotional_gap
    : JSON.stringify(gapIntelligence.emotional_gap ?? '');
  const physicalGap = typeof gapIntelligence.physical_gap === 'string'
    ? gapIntelligence.physical_gap
    : JSON.stringify(gapIntelligence.physical_gap ?? '');

  const gapStr = `${hiddenTension} ${emotionalGap} ${physicalGap}`.toLowerCase();
  const storyFrameText = storyFrame
    ? `${storyFrame.frame_name} ${storyFrame.frame_type} ${storyFrame.permission_model} ${storyFrame.retellable_alignment}`.toLowerCase()
    : '';

  // 1. Emotional Gap heuristic
  if (gapStr.includes('emotional') || gapStr.includes('vulnerability') || gapStr.includes('connection')) {
    scores.artifact += 3;
    scores.delay += 3;
  }

  // 2. Physical Gap heuristic
  if (gapStr.includes('physical') || gapStr.includes('intensity') || gapStr.includes('touch')) {
    scores.interrupt += 3;
    scores.location_shift += 3;
    scores.choice += 2;
  }

  // 3. Long-term relationship modifier
  if (isLongTerm || gapStr.includes('routine') || gapStr.includes('predictable')) {
    scores.timing_twist += 4;
    scores.already_there += 4;
    scores.third_party += 3;
  }

  if (storyFrameText.includes('delay') || storyFrameText.includes('countdown')) {
    scores.delay += 2;
    scores.timing_twist += 1;
  }

  if (storyFrameText.includes('artifact') || storyFrameText.includes('invitation') || storyFrameText.includes('note')) {
    scores.artifact += 2;
  }

  if (storyFrameText.includes('third party') || storyFrameText.includes('bartender') || storyFrameText.includes('auction')) {
    scores.third_party += 2;
  }

  if (storyFrame) {
    const boosts = STORY_FRAME_RETELLABLE_BOOSTS[storyFrame.frame_name];
    for (const [type, boost] of Object.entries(boosts)) {
      scores[type as RetellableTemplateType] += boost ?? 0;
    }
  }

  // 4. Band limitations
  if (bandLevel <= 4) {
    scores.artifact += 2;
    scores.delay += 2;
    scores.location_shift -= 10;
    scores.interrupt -= 5;
  } else if (bandLevel >= 6) {
    scores.interrupt += 3;
    scores.location_shift += 3;
    scores.choice += 2;
    scores.third_party += 2;
  }

  // 5. Intimacy Profile heuristics
  const profName = profile?.host_profile?.toLowerCase() || '';
  if (profName.includes('explorer')) {
    scores.interrupt += 3;
    scores.location_shift += 3;
  } else if (profName.includes('nurturer')) {
    scores.artifact += 3;
    scores.delay += 3;
  } else if (profName.includes('performer')) {
    scores.third_party += 3;
    scores.reveal += 3;
  } else if (profName.includes('architect')) {
    scores.timing_twist += 3;
    scores.already_there += 3;
  }

  // 6. Anti-repetition logic
  for (const past of pastHistory) {
    if (scores[past as RetellableTemplateType] !== undefined) {
      scores[past as RetellableTemplateType] = -999;
    }
  }

  // Select max score
  let chosen: RetellableTemplateType = 'artifact';
  let maxScore = -1000;
  for (const [type, score] of Object.entries(scores)) {
    if (score > maxScore) {
      maxScore = score;
      chosen = type as RetellableTemplateType;
    }
  }

  return {
    chosen_type: chosen,
    reason: storyFrame
      ? `Scored ${maxScore} based on gap intelligence, profile mapping, and story frame alignment with ${storyFrame.frame_name}.`
      : `Scored ${maxScore} based on gap intelligence and profile mapping.`,
    matched_gap: hiddenTension.substring(0, 50) + '...',
    matched_profile: profName,
    ...(storyFrame ? { matched_story_frame: storyFrame.frame_name } : {}),
    template: TEMPLATES[chosen]
  };
}
