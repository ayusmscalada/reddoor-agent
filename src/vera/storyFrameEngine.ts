import { GapIntelligence } from './gapIntelligence';
import { IntimacyProfile } from './intimacyProfile';
import { WhyLayer } from './whyEngine';

type RetellableAlignmentType =
  | 'artifact'
  | 'interrupt'
  | 'location_shift'
  | 'third_party'
  | 'reveal'
  | 'delay'
  | 'choice'
  | 'timing_twist'
  | 'already_there';

type SignalName =
  | 'emotional'
  | 'physical'
  | 'novelty'
  | 'intrigue'
  | 'control'
  | 'validation'
  | 'care'
  | 'countdown'
  | 'domestic';

export type StoryFrameName =
  | 'Seduction Agent'
  | 'Secret Admirer'
  | 'Top Secret'
  | 'Amnesia'
  | 'Forbidden Stranger'
  | 'Masseuse'
  | 'Hidden Invitation'
  | 'Shopping List'
  | 'Anonymous Note'
  | 'Stranger at the Bar'
  | 'Controlled Delay'
  | 'The Wrong Room'
  | 'Private Auction'
  | 'Last Message Before Midnight';

export type StoryFrameType =
  | 'authority_mission'
  | 'intrigue_reveal'
  | 'permission_escalation'
  | 'identity_disruption'
  | 'social_proof'
  | 'domestic_cover'
  | 'care_protocol'
  | 'countdown_directive';

export interface StoryFrameDebug {
  selected_frame: StoryFrameName;
  selection_reason: string;
  matched_gap: string;
  matched_profile: string;
  permission_model_strength: string;
  novelty_score: string;
}

export interface StoryFrameSelection {
  frame_name: StoryFrameName;
  frame_type: StoryFrameType;
  psychological_function: string;
  permission_model: string;
  host_role: string;
  partner_role: string;
  opening_hook: string;
  story_rules: string[];
  escalation_logic: string[];
  forbidden_elements: string[];
  retellable_alignment: string;
  frame_confidence_score: number;
  story_frame_debug: StoryFrameDebug;
}

interface StoryFrameDefinition extends Omit<StoryFrameSelection, 'frame_confidence_score' | 'story_frame_debug' | 'retellable_alignment'> {
  retellable_alignment: string;
  preferred_retellables: RetellableAlignmentType[];
  permission_strength: number;
  asymmetry_strength: number;
  low_band_safe: boolean;
  high_control: boolean;
  high_risk: boolean;
  long_term_bias: boolean;
  emotional_reveal: boolean;
  third_party_validation: boolean;
  profile_affinities: Array<'explorer' | 'nurturer' | 'performer' | 'architect'>;
  signal_affinities: SignalName[];
}

interface StoryFrameAssessment {
  frame: StoryFrameDefinition;
  score: number;
  noveltyScore: number;
  valid: boolean;
  reasons: string[];
  matchedProfile: string;
  matchedGap: string;
}

interface SelectionContext {
  bandLevel: number | null;
  isLongTerm: boolean;
  profiles: string[];
  storyFrameHistory: string[];
  retellableHistory: string[];
  actualRetellable: RetellableAlignmentType | null;
  combinedText: string;
  signals: Record<SignalName, number>;
}

const BASE_STORY_RULES = [
  'stay in character once the first signal lands',
  'do not explain the frame while it is active',
  'silence is default between meaningful beats',
  'host and partner never receive mirrored information',
  'every action must map to a real-world trigger or object'
];

const BASE_FORBIDDEN_ELEMENTS = [
  'no casual joking once the frame is live',
  'no breaking character to reassure too early',
  'no over-explaining the psychology',
  'no mirrored instructions across both channels'
];

function frameDefinition(input: Omit<StoryFrameDefinition, 'story_rules' | 'forbidden_elements'> & {
  story_rules?: string[];
  forbidden_elements?: string[];
}): StoryFrameDefinition {
  return {
    ...input,
    story_rules: [...BASE_STORY_RULES, ...(input.story_rules ?? [])],
    forbidden_elements: [...BASE_FORBIDDEN_ELEMENTS, ...(input.forbidden_elements ?? [])]
  };
}

const FRAME_LIBRARY: StoryFrameDefinition[] = [
  frameDefinition({
    frame_name: 'Seduction Agent',
    frame_type: 'authority_mission',
    psychological_function: 'Converts bold escalation into disciplined mission compliance so neither partner experiences it as random or needy.',
    permission_model: 'You are not being unusually bold. You are completing a mission with a chain of command and a deadline.',
    host_role: 'Handler',
    partner_role: 'Operative',
    opening_hook: 'There is no time for questions. Get back in your car immediately.',
    retellable_alignment: 'Best when the peak arrives as an interrupt, third-party handoff, or forced choice that feels operational instead of romantic.',
    preferred_retellables: ['interrupt', 'third_party', 'choice', 'timing_twist'],
    permission_strength: 10,
    asymmetry_strength: 9,
    low_band_safe: false,
    high_control: true,
    high_risk: true,
    long_term_bias: false,
    emotional_reveal: false,
    third_party_validation: false,
    profile_affinities: ['architect', 'explorer'],
    signal_affinities: ['physical', 'control', 'intrigue'],
    story_rules: [
      'instructions must be short, cold, and precise',
      'every escalation is framed as mission progress',
      'the host never asks for permission in plain language'
    ],
    escalation_logic: [
      'Opening -> a directive drops with no soft lead-in; the mission is already underway.',
      'Delay -> the operative must comply with one or two small instructions before understanding the target state.',
      'Trigger -> a location cue, timed message, or third-party handoff confirms the mission is live.',
      'Reveal -> the operative realizes the mission was always personal, not abstract.',
      'Retellable Peak -> a final instruction changes the room, route, or body language in one decisive move.',
      'Morning After -> the handler gives one line only and refuses a full debrief.'
    ],
    forbidden_elements: [
      'no soft disclaimers',
      'no casual flirting outside the frame',
      'no asking what they want in the middle of the mission'
    ]
  }),
  frameDefinition({
    frame_name: 'Secret Admirer',
    frame_type: 'intrigue_reveal',
    psychological_function: 'Turns emotional distance into proof of deep attention, allowing tenderness to arrive through discovery instead of confession.',
    permission_model: 'You are not making a heavy emotional speech. You are following evidence left by someone who has been paying attention.',
    host_role: 'Architect',
    partner_role: 'Receiver',
    opening_hook: 'Do not answer the obvious question. Let the evidence answer it for you.',
    retellable_alignment: 'Works best with artifacts, delayed reveals, or an already-there twist that proves the pattern was unfolding before anyone named it.',
    preferred_retellables: ['artifact', 'reveal', 'already_there', 'delay'],
    permission_strength: 9,
    asymmetry_strength: 10,
    low_band_safe: true,
    high_control: false,
    high_risk: false,
    long_term_bias: false,
    emotional_reveal: true,
    third_party_validation: false,
    profile_affinities: ['nurturer'],
    signal_affinities: ['emotional', 'intrigue'],
    story_rules: [
      'every sign should feel discovered, not announced',
      'the host never claims credit before the peak',
      'objects and traces matter more than speeches'
    ],
    escalation_logic: [
      'Opening -> the receiver notices a sign that somebody has been seeing them clearly.',
      'Delay -> more proof appears without source attribution, tightening anticipation.',
      'Trigger -> a note, object, or missing explanation pushes them to keep following.',
      'Reveal -> the pattern of attention becomes undeniable.',
      'Retellable Peak -> the hidden architect is revealed through a concrete, cinematic detail.',
      'Morning After -> no one over-explains; the receiver carries the evidence forward.'
    ],
    forbidden_elements: [
      'no instant confession',
      'no signed reveal before the live phase',
      'no generic compliments'
    ]
  }),
  frameDefinition({
    frame_name: 'Top Secret',
    frame_type: 'authority_mission',
    psychological_function: 'Uses secrecy to create disciplined anticipation and make withholding feel protective rather than evasive.',
    permission_model: 'You are not being withholding. You are protecting classified information until clearance is earned.',
    host_role: 'Controller',
    partner_role: 'Clearance Holder',
    opening_hook: 'You do not have the full file yet. That is deliberate.',
    retellable_alignment: 'Supports delay, artifact, and reveal peaks that feel like classified material finally being opened.',
    preferred_retellables: ['delay', 'artifact', 'reveal', 'already_there'],
    permission_strength: 9,
    asymmetry_strength: 9,
    low_band_safe: true,
    high_control: true,
    high_risk: false,
    long_term_bias: true,
    emotional_reveal: false,
    third_party_validation: false,
    profile_affinities: ['architect'],
    signal_affinities: ['intrigue', 'control', 'novelty'],
    story_rules: [
      'treat every withheld detail as classified, not coy',
      'the frame should feel procedural, not playful',
      'clearance is granted in stages only'
    ],
    escalation_logic: [
      'Opening -> access is restricted and the frame establishes rank immediately.',
      'Delay -> one or two pieces of information are intentionally redacted.',
      'Trigger -> a directive or object upgrades the partner from observer to clearance holder.',
      'Reveal -> classified meaning is unlocked in a controlled sequence.',
      'Retellable Peak -> the final file, object, or instruction lands with full context.',
      'Morning After -> keep the classified tone; no soft recap.'
    ],
    forbidden_elements: [
      'no wink-at-the-camera humor',
      'no dropping the secrecy frame early'
    ]
  }),
  frameDefinition({
    frame_name: 'Amnesia',
    frame_type: 'identity_disruption',
    psychological_function: 'Breaks routine by letting the couple re-encounter each other as if recognition is arriving in stages.',
    permission_model: 'You are not replaying the same relationship. You are letting memory return in controlled fragments.',
    host_role: 'Archivist',
    partner_role: 'Recovered Memory',
    opening_hook: 'Act like this has happened before. Do not explain when.',
    retellable_alignment: 'Best with reveals, location shifts, or already-there peaks that make the ordinary feel newly recovered.',
    preferred_retellables: ['reveal', 'already_there', 'location_shift', 'timing_twist'],
    permission_strength: 8,
    asymmetry_strength: 8,
    low_band_safe: true,
    high_control: false,
    high_risk: false,
    long_term_bias: true,
    emotional_reveal: true,
    third_party_validation: false,
    profile_affinities: ['explorer', 'nurturer'],
    signal_affinities: ['novelty', 'emotional', 'intrigue'],
    story_rules: [
      'treat familiar details like rediscovered evidence',
      'routine objects should be recontextualized, not replaced with spectacle',
      'the reveal should feel like recognition, not exposition'
    ],
    escalation_logic: [
      'Opening -> something familiar is treated as if it has just been remembered.',
      'Delay -> the partner gets partial recognition without explanation.',
      'Trigger -> a repeated phrase, object, or room flip deepens the false amnesia.',
      'Reveal -> ordinary history becomes strange and newly charged.',
      'Retellable Peak -> a recovered detail reframes the entire night.',
      'Morning After -> let the memory feel half-real by refusing to over-clarify it.'
    ],
    forbidden_elements: [
      'no melodramatic fake-memory dialogue',
      'no medical language or realism that collapses the frame'
    ]
  }),
  frameDefinition({
    frame_name: 'Forbidden Stranger',
    frame_type: 'permission_escalation',
    psychological_function: 'Creates permission for unfamiliar behavior by temporarily treating familiarity as off-limits.',
    permission_model: 'You are not acting out of character. You are following the rules of an encounter where familiar scripts are forbidden.',
    host_role: 'Controller',
    partner_role: 'Stranger',
    opening_hook: 'For the next hour, familiarity is the one thing you are not allowed to use.',
    retellable_alignment: 'Needs a choice, location shift, interrupt, or third-party beat that makes the couple behave like first contact under pressure.',
    preferred_retellables: ['choice', 'location_shift', 'interrupt', 'third_party'],
    permission_strength: 9,
    asymmetry_strength: 9,
    low_band_safe: false,
    high_control: false,
    high_risk: true,
    long_term_bias: false,
    emotional_reveal: false,
    third_party_validation: false,
    profile_affinities: ['explorer', 'performer'],
    signal_affinities: ['physical', 'novelty', 'intrigue'],
    story_rules: [
      'ban routine pet names and familiar shorthand while the frame is live',
      'use environmental cues to keep the stranger logic believable',
      'the host can steer but cannot explain'
    ],
    escalation_logic: [
      'Opening -> the couple is instructed to suspend their normal script.',
      'Delay -> distance and observation replace immediate familiarity.',
      'Trigger -> a room change, outside cue, or stranger-facing prompt activates the encounter.',
      'Reveal -> the risk is that they recognize each other differently inside the frame.',
      'Retellable Peak -> the moment of contact lands as if it should not have been possible.',
      'Morning After -> do not joke the frame away.'
    ],
    forbidden_elements: [
      'no collapsing into normal couple banter mid-frame',
      'no obvious roleplay dialogue'
    ]
  }),
  frameDefinition({
    frame_name: 'Masseuse',
    frame_type: 'care_protocol',
    psychological_function: 'Routes intensity through structured care so attention, touch, and patience feel earned rather than abrupt.',
    permission_model: 'You are not suddenly becoming intense. You are following a care ritual with rules, pace, and restraint.',
    host_role: 'Care Director',
    partner_role: 'Receiver',
    opening_hook: 'Slow down. Precision matters more than speed tonight.',
    retellable_alignment: 'Works with delay, artifact, or reveal peaks where careful preparation pays off in a single unmistakable moment.',
    preferred_retellables: ['delay', 'artifact', 'reveal'],
    permission_strength: 8,
    asymmetry_strength: 7,
    low_band_safe: true,
    high_control: false,
    high_risk: false,
    long_term_bias: false,
    emotional_reveal: true,
    third_party_validation: false,
    profile_affinities: ['nurturer'],
    signal_affinities: ['care', 'emotional', 'physical'],
    story_rules: [
      'care cues outrank speed at every stage',
      'the ritual should feel intentional, not clinical',
      'restraint is part of the pressure'
    ],
    escalation_logic: [
      'Opening -> the frame establishes pace, patience, and observation.',
      'Delay -> preparation itself becomes a source of anticipation.',
      'Trigger -> one sensory cue signals the ritual has moved from setup to live.',
      'Reveal -> the care pattern turns out to be more charged than it first appeared.',
      'Retellable Peak -> one precise, prepared act lands with full weight.',
      'Morning After -> keep the aftermath minimal and grounded.'
    ],
    forbidden_elements: [
      'no clinical jargon',
      'no rushed escalation that breaks the care frame'
    ]
  }),
  frameDefinition({
    frame_name: 'Hidden Invitation',
    frame_type: 'intrigue_reveal',
    psychological_function: 'Lets permission arrive through discovery, making the partner feel selected rather than directly persuaded.',
    permission_model: 'You are not pushing the moment. You are placing an invitation that can be discovered and accepted on its own terms.',
    host_role: 'Architect',
    partner_role: 'Invitee',
    opening_hook: 'Do not announce the invitation. Place it where it can find them first.',
    retellable_alignment: 'Best with artifacts, reveal beats, and delay structures that let invitation become inevitability.',
    preferred_retellables: ['artifact', 'reveal', 'delay'],
    permission_strength: 8,
    asymmetry_strength: 9,
    low_band_safe: true,
    high_control: false,
    high_risk: false,
    long_term_bias: false,
    emotional_reveal: true,
    third_party_validation: false,
    profile_affinities: ['nurturer', 'explorer'],
    signal_affinities: ['intrigue', 'emotional'],
    story_rules: [
      'the invitation should feel found, not delivered face to face',
      'the host must let the partner step toward the frame voluntarily',
      'keep the invitation specific and loaded, never broad'
    ],
    escalation_logic: [
      'Opening -> something appears that feels meant for one person only.',
      'Delay -> the partner sits with the invitation before the host clarifies anything.',
      'Trigger -> accepting the invitation changes the rules of the evening.',
      'Reveal -> the invitation turns out to be bigger than it first looked.',
      'Retellable Peak -> the hidden invitation opens into a concrete payoff.',
      'Morning After -> leave the invitation itself in their memory, not your explanation.'
    ],
    forbidden_elements: [
      'no asking if they are interested in the frame',
      'no explaining what the invitation means too early'
    ]
  }),
  frameDefinition({
    frame_name: 'Shopping List',
    frame_type: 'domestic_cover',
    psychological_function: 'Uses ordinary domestic cover to hide a second reality, making routine itself the camouflage.',
    permission_model: 'You are not manufacturing drama. You are following an ordinary list that hides a second meaning.',
    host_role: 'Architect',
    partner_role: 'Participant',
    opening_hook: 'Treat the list like it is ordinary. That is what makes it work.',
    retellable_alignment: 'Pairs best with artifacts, already-there twists, and delays that turn ordinary errands into a reveal.',
    preferred_retellables: ['artifact', 'already_there', 'delay'],
    permission_strength: 8,
    asymmetry_strength: 8,
    low_band_safe: true,
    high_control: false,
    high_risk: false,
    long_term_bias: true,
    emotional_reveal: false,
    third_party_validation: false,
    profile_affinities: ['architect', 'nurturer'],
    signal_affinities: ['domestic', 'novelty', 'intrigue'],
    story_rules: [
      'ordinary details should carry the frame, not flashy props',
      'the second meaning must stay invisible until the reveal',
      'use routine as camouflage, not as filler'
    ],
    escalation_logic: [
      'Opening -> a normal domestic task is framed without emphasis.',
      'Delay -> the list accumulates strange precision without explanation.',
      'Trigger -> one item or instruction suddenly matters more than it should.',
      'Reveal -> the ordinary list is shown to have been coded all along.',
      'Retellable Peak -> the most ordinary object becomes the unforgettable hinge.',
      'Morning After -> do not over-narrate the trick.'
    ],
    forbidden_elements: [
      'no cartoonish scavenger-hunt energy',
      'no last-minute wink that ruins the camouflage'
    ]
  }),
  frameDefinition({
    frame_name: 'Anonymous Note',
    frame_type: 'intrigue_reveal',
    psychological_function: 'Creates tension through identity withholding so the partner moves toward the frame before certainty arrives.',
    permission_model: 'You are not overstepping. You are responding to a note that refuses ordinary identity.',
    host_role: 'Architect',
    partner_role: 'Receiver',
    opening_hook: 'Leave the note unsigned. Let the certainty arrive later.',
    retellable_alignment: 'Best with artifacts, delay structures, and reveal peaks that reward sustained uncertainty.',
    preferred_retellables: ['artifact', 'delay', 'reveal'],
    permission_strength: 8,
    asymmetry_strength: 10,
    low_band_safe: true,
    high_control: false,
    high_risk: false,
    long_term_bias: false,
    emotional_reveal: true,
    third_party_validation: false,
    profile_affinities: ['nurturer'],
    signal_affinities: ['emotional', 'intrigue'],
    story_rules: [
      'the note must create motion, not explain itself',
      'identity is withheld until the frame has leverage',
      'handwriting, placement, and timing matter'
    ],
    escalation_logic: [
      'Opening -> the unsigned note destabilizes the ordinary mood.',
      'Delay -> the partner carries unanswered identity tension.',
      'Trigger -> a second clue or live instruction confirms the note was deliberate.',
      'Reveal -> the source becomes undeniable only after the partner has acted differently.',
      'Retellable Peak -> the note pays off in a concrete, cinematic reveal.',
      'Morning After -> let the unsigned tone echo longer than the explanation.'
    ],
    forbidden_elements: [
      'no cute or overly literary wording',
      'no signing the note before the peak'
    ]
  }),
  frameDefinition({
    frame_name: 'Stranger at the Bar',
    frame_type: 'social_proof',
    psychological_function: 'Uses an outside social surface to make the couple feel newly visible to each other.',
    permission_model: 'You are not forcing novelty. The room is handing you a different script and you are stepping into it.',
    host_role: 'Director',
    partner_role: 'Participant',
    opening_hook: 'Act like the room changed first. You are just keeping up.',
    retellable_alignment: 'Needs a third-party handoff, interrupt, choice, or location cue so the social surface feels real.',
    preferred_retellables: ['third_party', 'interrupt', 'choice', 'location_shift'],
    permission_strength: 9,
    asymmetry_strength: 8,
    low_band_safe: false,
    high_control: false,
    high_risk: true,
    long_term_bias: false,
    emotional_reveal: false,
    third_party_validation: true,
    profile_affinities: ['performer', 'explorer'],
    signal_affinities: ['physical', 'validation', 'novelty'],
    story_rules: [
      'the world must appear to hand the frame to the couple',
      'outside witnesses should sharpen the charge, not expose the plan',
      'the host cannot overmanage in plain view'
    ],
    escalation_logic: [
      'Opening -> the environment carries the first signal.',
      'Delay -> the couple stays slightly apart from their usual script.',
      'Trigger -> a bartender, server, or social cue turns the frame from atmosphere into action.',
      'Reveal -> the outside surface has been steering the couple toward one moment.',
      'Retellable Peak -> the room itself seems to endorse the climax.',
      'Morning After -> preserve the mystery of how public it felt without explaining the mechanics.'
    ],
    forbidden_elements: [
      'no embarrassing spectacle',
      'no overexposure of the plan to actual strangers'
    ]
  }),
  frameDefinition({
    frame_name: 'Controlled Delay',
    frame_type: 'countdown_directive',
    psychological_function: 'Turns waiting into pressure so compliance feels like discipline rather than hesitation.',
    permission_model: 'You are not hesitating. You are obeying a delay that increases the charge by refusing immediate payoff.',
    host_role: 'Controller',
    partner_role: 'Receiver',
    opening_hook: 'Not yet. Hold the line exactly as instructed.',
    retellable_alignment: 'Best with delay, timing-twist, and reveal peaks where restraint itself becomes the engine.',
    preferred_retellables: ['delay', 'timing_twist', 'reveal'],
    permission_strength: 9,
    asymmetry_strength: 8,
    low_band_safe: true,
    high_control: true,
    high_risk: false,
    long_term_bias: true,
    emotional_reveal: true,
    third_party_validation: false,
    profile_affinities: ['architect', 'nurturer'],
    signal_affinities: ['emotional', 'intrigue', 'control', 'countdown', 'novelty'],
    story_rules: [
      'delay is the mechanic, not dead air',
      'every wait must sharpen pressure, not flatten it',
      'reveals come only after disciplined restraint'
    ],
    escalation_logic: [
      'Opening -> the frame establishes that timing is non-negotiable.',
      'Delay -> one or more waits force both people to act with more control than usual.',
      'Trigger -> a countdown edge or timed instruction releases the next stage.',
      'Reveal -> the delay makes the reveal hit harder than an immediate move would.',
      'Retellable Peak -> the most charged moment lands because something was intentionally withheld.',
      'Morning After -> do not immediately unpack why the wait mattered.'
    ],
    forbidden_elements: [
      'no apologizing for the delay',
      'no busywork that dilutes the countdown'
    ]
  }),
  frameDefinition({
    frame_name: 'The Wrong Room',
    frame_type: 'identity_disruption',
    psychological_function: 'Uses controlled disorientation to break routine and make the familiar feel illicitly new.',
    permission_model: 'You are not improvising recklessly. You are following a planned disorientation that breaks the routine cleanly.',
    host_role: 'Mission Director',
    partner_role: 'Participant',
    opening_hook: 'Walk in like this is the right place. Correcting it too early would ruin everything.',
    retellable_alignment: 'Works best with location shifts, interrupts, and reveals that weaponize a sudden change of setting.',
    preferred_retellables: ['location_shift', 'interrupt', 'reveal'],
    permission_strength: 8,
    asymmetry_strength: 8,
    low_band_safe: false,
    high_control: true,
    high_risk: true,
    long_term_bias: true,
    emotional_reveal: false,
    third_party_validation: false,
    profile_affinities: ['explorer', 'architect'],
    signal_affinities: ['novelty', 'intrigue', 'control'],
    story_rules: [
      'disorientation must feel deliberate, not sloppy',
      'the host should move like they expected this exact rupture',
      'the reveal depends on holding certainty through the room switch'
    ],
    escalation_logic: [
      'Opening -> the couple is moved into a slight but believable wrongness.',
      'Delay -> no one fixes the wrongness immediately.',
      'Trigger -> the incorrect room or place starts producing correct signals.',
      'Reveal -> the wrongness is exposed as the plan.',
      'Retellable Peak -> the environmental turn becomes the story people repeat later.',
      'Morning After -> do not explain every layer of the trick.'
    ],
    forbidden_elements: [
      'no chaotic logistics',
      'no reveal that depends on actual confusion or distress'
    ]
  }),
  frameDefinition({
    frame_name: 'Private Auction',
    frame_type: 'social_proof',
    psychological_function: 'Creates externalized value and competition so desire feels chosen, ranked, and earned.',
    permission_model: 'You are not asking directly for desire. You are bidding for attention inside a ritual with rules and stakes.',
    host_role: 'Auctioneer',
    partner_role: 'Participant',
    opening_hook: 'Nothing in this room is free. Not even attention.',
    retellable_alignment: 'Needs third-party cues, choices, or reveal beats that make value feel publicly or structurally validated.',
    preferred_retellables: ['third_party', 'choice', 'reveal'],
    permission_strength: 9,
    asymmetry_strength: 8,
    low_band_safe: false,
    high_control: true,
    high_risk: true,
    long_term_bias: false,
    emotional_reveal: false,
    third_party_validation: true,
    profile_affinities: ['performer'],
    signal_affinities: ['validation', 'physical', 'control'],
    story_rules: [
      'stakes must feel symbolic, never transactional',
      'the ritual should validate attention, not cheapen it',
      'bids can be silent, behavioral, or object-based'
    ],
    escalation_logic: [
      'Opening -> the room frames attention as scarce and structured.',
      'Delay -> the partner senses value before access.',
      'Trigger -> a bid, token, or third-party cue moves the ritual forward.',
      'Reveal -> the competition was always designed for one person to win.',
      'Retellable Peak -> the winning moment lands with public or structural validation.',
      'Morning After -> do not collapse it into ordinary explanation.'
    ],
    forbidden_elements: [
      'no crude transactional language',
      'no actual public exposure that breaks safety'
    ]
  }),
  frameDefinition({
    frame_name: 'Last Message Before Midnight',
    frame_type: 'countdown_directive',
    psychological_function: 'Uses a closing window to turn attention and obedience into urgency without sentimentality.',
    permission_model: 'You are not sending a needy last-minute message. You are delivering the final instruction before the window closes.',
    host_role: 'Handler',
    partner_role: 'Receiver',
    opening_hook: 'If you are going to say it, send it before midnight. After that, the window closes.',
    retellable_alignment: 'Best with timing twists, delays, and artifact reveals where the countdown changes how both people move.',
    preferred_retellables: ['timing_twist', 'delay', 'artifact'],
    permission_strength: 8,
    asymmetry_strength: 8,
    low_band_safe: true,
    high_control: true,
    high_risk: false,
    long_term_bias: false,
    emotional_reveal: true,
    third_party_validation: false,
    profile_affinities: ['architect', 'nurturer'],
    signal_affinities: ['emotional', 'countdown', 'intrigue'],
    story_rules: [
      'time pressure must stay clean and specific',
      'one message matters more than many',
      'the cutoff is part of the permission structure'
    ],
    escalation_logic: [
      'Opening -> the countdown creates immediate stakes.',
      'Delay -> the message is withheld until it can matter.',
      'Trigger -> the clock or a specific deadline activates the frame.',
      'Reveal -> the final message reframes everything leading up to it.',
      'Retellable Peak -> the clock-bound move becomes the part they repeat later.',
      'Morning After -> let the deadline echo instead of explaining it away.'
    ],
    forbidden_elements: [
      'no rambling late-night confession energy',
      'no sending multiple backup messages that weaken the frame'
    ]
  })
];

const FRAME_LOOKUP = new Map(
  FRAME_LIBRARY.map(frame => [normalize(frame.frame_name), frame])
);

const EMOTIONAL_PRIORITY_FRAMES = new Set<StoryFrameName>([
  'Secret Admirer',
  'Anonymous Note',
  'Controlled Delay',
  'Hidden Invitation'
]);

const PHYSICAL_PRIORITY_FRAMES = new Set<StoryFrameName>([
  'Seduction Agent',
  'Forbidden Stranger',
  'Stranger at the Bar',
  'Private Auction'
]);

const LONG_TERM_PRIORITY_FRAMES = new Set<StoryFrameName>([
  'Amnesia',
  'The Wrong Room',
  'Top Secret',
  'Controlled Delay'
]);

const EXPLORER_PRIORITY_FRAMES = new Set<StoryFrameName>([
  'Amnesia',
  'Forbidden Stranger',
  'Stranger at the Bar',
  'The Wrong Room'
]);

const NURTURER_PRIORITY_FRAMES = new Set<StoryFrameName>([
  'Secret Admirer',
  'Anonymous Note',
  'Hidden Invitation',
  'Masseuse',
  'Controlled Delay'
]);

const PERFORMER_PRIORITY_FRAMES = new Set<StoryFrameName>([
  'Stranger at the Bar',
  'Private Auction',
  'Forbidden Stranger'
]);

const ARCHITECT_PRIORITY_FRAMES = new Set<StoryFrameName>([
  'Seduction Agent',
  'Top Secret',
  'Controlled Delay',
  'Shopping List'
]);

const SIGNAL_KEYWORDS: Record<SignalName, string[]> = {
  emotional: ['emotional', 'seen', 'missed', 'vulnerability', 'connection', 'soft', 'guarded', 'distance', 'reassure', 'affection'],
  physical: ['physical', 'touch', 'desire', 'intensity', 'bold', 'heat', 'body', 'contact', 'thrill'],
  novelty: ['routine', 'predictable', 'years', 'long-term', 'long term', 'married', 'kids', 'work', 'again', 'never tried', 'new'],
  intrigue: ['secret', 'anonymous', 'mystery', 'unknown', 'note', 'invitation', 'withhold', 'delay', 'observe'],
  control: ['control', 'directive', 'instructions', 'discipline', 'command', 'precision', 'authority', 'mission'],
  validation: ['perform', 'seen', 'audience', 'bartender', 'waiter', 'public', 'validation', 'noticed'],
  care: ['care', 'gentle', 'comfort', 'warm', 'slow', 'safe', 'tender', 'restraint'],
  countdown: ['midnight', 'deadline', 'countdown', 'before', 'last message', 'window closes', 'not yet'],
  domestic: ['shopping list', 'errands', 'home', 'kitchen', 'ordinary', 'domestic', 'table', 'groceries']
};

function normalize(value: string): string {
  return value.toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
}

function countKeywordHits(text: string, keywords: string[]): number {
  return keywords.reduce((total, keyword) => total + (text.includes(keyword) ? 1 : 0), 0);
}

function clamp(value: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, value));
}

function extractBandLevel(coupleBrief: string): number | null {
  const match = coupleBrief.match(/band(?: level)?\s*[:=]\s*(\d+)/i);
  if (!match) {
    return null;
  }

  const parsed = Number.parseInt(match[1] ?? '', 10);
  return Number.isNaN(parsed) ? null : parsed;
}

function extractTaggedList(coupleBrief: string, label: string): string[] {
  const regex = new RegExp(`^${label}:\\s*(.+)$`, 'im');
  const match = coupleBrief.match(regex);
  const raw = match?.[1]?.trim();
  if (!raw || normalize(raw) === 'none') {
    return [];
  }

  return raw
    .split('|')
    .map(item => item.trim())
    .filter((item): item is string => item.length > 0);
}

function extractRetellableType(retellableMoment: unknown): RetellableAlignmentType | null {
  if (!retellableMoment) {
    return null;
  }

  if (typeof retellableMoment === 'string') {
    return retellableMoment as RetellableAlignmentType;
  }

  if (typeof retellableMoment === 'object') {
    const candidate = retellableMoment as { chosen_type?: string; type?: string };
    const value = candidate.chosen_type ?? candidate.type;
    return value ? (value as RetellableAlignmentType) : null;
  }

  return null;
}

function describeMatchedGap(context: SelectionContext): string {
  const orderedSignals = (Object.entries(context.signals) as Array<[string, number]>)
    .map(([signal, score]) => [signal as SignalName, score] as [SignalName, number])
    .sort((left, right) => right[1] - left[1]);

  const strongest = orderedSignals[0];
  if (!strongest || strongest[1] <= 0) {
    return 'mixed tension profile';
  }

  switch (strongest[0]) {
    case 'emotional':
      return 'high emotional gap';
    case 'physical':
      return 'high physical permission need';
    case 'novelty':
      return 'long-term routine disruption';
    case 'intrigue':
      return 'anticipation and secrecy pressure';
    case 'control':
      return 'directive structure requirement';
    case 'validation':
      return 'third-party validation pressure';
    case 'care':
      return 'care-led intensity';
    case 'countdown':
      return 'deadline-driven anticipation';
    case 'domestic':
      return 'ordinary-life camouflage';
    default:
      return 'mixed tension profile';
  }
}

function describeRetellableAlignment(
  frame: StoryFrameDefinition,
  actualRetellable: RetellableAlignmentType | null
): string {
  if (actualRetellable && frame.preferred_retellables.includes(actualRetellable)) {
    return `${frame.retellable_alignment} Current peak type "${actualRetellable}" is fully aligned with the frame.`;
  }

  if (actualRetellable) {
    return `${frame.retellable_alignment} Current peak type "${actualRetellable}" is acceptable only if the frame rules stay intact.`;
  }

  return `${frame.retellable_alignment} Preferred peak types: ${frame.preferred_retellables.join(', ')}.`;
}

function buildSelectionContext(
  coupleBrief: string,
  gapIntelligence: GapIntelligence,
  whyLayer: WhyLayer,
  intimacyProfile: IntimacyProfile,
  retellableMoment: unknown
): SelectionContext {
  const hostMotivations = Array.isArray(whyLayer.host_motivations) ? whyLayer.host_motivations : [];
  const partnerMotivations = Array.isArray(whyLayer.partner_motivations) ? whyLayer.partner_motivations : [];
  const emotionalDrivers = Array.isArray(whyLayer.emotional_drivers) ? whyLayer.emotional_drivers : [];
  const tensionPoints = Array.isArray(whyLayer.tension_points) ? whyLayer.tension_points : [];

  const combinedText = [
    coupleBrief,
    gapIntelligence.emotional_gap,
    gapIntelligence.physical_gap,
    gapIntelligence.hidden_tension,
    whyLayer.desired_outcome,
    whyLayer.invisible_objective,
    hostMotivations.join(' '),
    partnerMotivations.join(' '),
    emotionalDrivers.join(' '),
    tensionPoints.join(' ')
  ].join(' ').toLowerCase();

  const signals = Object.fromEntries(
    Object.entries(SIGNAL_KEYWORDS).map(([signal, keywords]) => [
      signal,
      countKeywordHits(combinedText, keywords)
    ])
  ) as Record<SignalName, number>;

  const profiles = [intimacyProfile.host_profile, intimacyProfile.partner_profile]
    .map(profile => (profile ?? '').toLowerCase())
    .filter((profile): profile is string => profile.length > 0);

  const isLongTerm =
    /LONG_TERM_HINT:\s*true/i.test(coupleBrief) ||
    /long[- ]term|years|married|kids|routine|predictable|history|twelve years|12 years/i.test(coupleBrief) ||
    signals.novelty >= 2;

  return {
    bandLevel: extractBandLevel(coupleBrief),
    isLongTerm,
    profiles,
    storyFrameHistory: extractTaggedList(coupleBrief, 'STORY_FRAME_HISTORY'),
    retellableHistory: extractTaggedList(coupleBrief, 'RETELLABLE_HISTORY'),
    actualRetellable: extractRetellableType(retellableMoment),
    combinedText,
    signals
  };
}

function scoreProfileMatch(frame: StoryFrameDefinition, profiles: string[], reasons: string[]): string {
  const matched = profiles.find(profile => frame.profile_affinities.includes(profile as StoryFrameDefinition['profile_affinities'][number]));
  if (matched) {
    reasons.push(`${matched} profile match`);
    return matched;
  }

  return 'mixed';
}

function scoreStoryFrame(frame: StoryFrameDefinition, context: SelectionContext): StoryFrameAssessment {
  const reasons: string[] = [];
  let score = 0;

  for (const affinity of frame.signal_affinities) {
    const hits = context.signals[affinity];
    if (hits > 0) {
      score += Math.min(hits, 4);
    }
  }

  if (context.signals.emotional >= 2 && EMOTIONAL_PRIORITY_FRAMES.has(frame.frame_name)) {
    score += 4;
    reasons.push('emotional gap priority');
  }

  if (context.signals.physical >= 2 && PHYSICAL_PRIORITY_FRAMES.has(frame.frame_name)) {
    score += 4;
    reasons.push('physical permission priority');
  }

  if (context.isLongTerm && LONG_TERM_PRIORITY_FRAMES.has(frame.frame_name)) {
    score += 4;
    reasons.push('long-term routine disruption');
  }

  if (context.bandLevel !== null && context.bandLevel <= 3) {
    if (frame.low_band_safe) {
      score += 3;
      reasons.push('low-band safe intrigue');
    }
    if (frame.high_risk) {
      score -= 7;
      reasons.push('band too low for aggressive frame');
    }
  }

  if (context.bandLevel !== null && context.bandLevel >= 6 && frame.high_control) {
    score += 3;
    reasons.push('high-band control tolerance');
  }

  if (context.profiles.some(profile => profile.includes('explorer')) && EXPLORER_PRIORITY_FRAMES.has(frame.frame_name)) {
    score += 3;
    reasons.push('explorer novelty fit');
  }

  if (context.profiles.some(profile => profile.includes('nurturer')) && NURTURER_PRIORITY_FRAMES.has(frame.frame_name)) {
    score += 3;
    reasons.push('nurturer emotional reveal fit');
  }

  if (context.profiles.some(profile => profile.includes('performer')) && PERFORMER_PRIORITY_FRAMES.has(frame.frame_name)) {
    score += 3;
    reasons.push('performer validation fit');
  }

  if (context.profiles.some(profile => profile.includes('architect')) && ARCHITECT_PRIORITY_FRAMES.has(frame.frame_name)) {
    score += 3;
    reasons.push('architect control fit');
  }

  const recentFrameName = context.storyFrameHistory[0];
  if (recentFrameName && normalize(recentFrameName) === normalize(frame.frame_name)) {
    reasons.push('same frame used last time');
  }

  const recentFrameRepeats = context.storyFrameHistory
    .slice(0, 4)
    .filter(past => normalize(past) === normalize(frame.frame_name)).length;
  const recentTypeRepeats = context.storyFrameHistory
    .slice(0, 3)
    .map(past => FRAME_LOOKUP.get(normalize(past)))
    .filter((pastFrame): pastFrame is StoryFrameDefinition => Boolean(pastFrame))
    .filter(pastFrame => pastFrame.frame_type === frame.frame_type).length;
  const retellableOverlap = context.retellableHistory
    .slice(0, 3)
    .map(item => normalize(item))
    .filter(item => frame.preferred_retellables.map(type => normalize(type)).includes(item)).length;

  score -= recentFrameRepeats * 4;
  score -= recentTypeRepeats * 2;
  score -= retellableOverlap * 2;

  const noveltyScore = clamp(10 - recentFrameRepeats * 4 - recentTypeRepeats * 2 - retellableOverlap * 2, 0, 10);
  const matchedProfile = scoreProfileMatch(frame, context.profiles, reasons);
  const matchedGap = describeMatchedGap(context);

  const invalidByHistory = Boolean(recentFrameName && normalize(recentFrameName) === normalize(frame.frame_name));
  const invalidByBand = Boolean(context.bandLevel !== null && context.bandLevel <= 3 && frame.high_risk);
  const invalidByFit = score < 5;
  const valid =
    frame.permission_strength >= 7 &&
    frame.asymmetry_strength >= 7 &&
    frame.preferred_retellables.length > 0 &&
    !invalidByHistory &&
    !invalidByBand &&
    !invalidByFit;

  return {
    frame,
    score,
    noveltyScore,
    valid,
    reasons,
    matchedProfile,
    matchedGap
  };
}

function buildSelectionReason(best: StoryFrameAssessment): string {
  const topReasons = best.reasons.slice(0, 4);
  if (topReasons.length === 0) {
    return `${best.frame.frame_name} won on permission strength, asymmetry, and novelty protection.`;
  }

  return `${best.frame.frame_name} won because ${topReasons.join(', ')}.`;
}

function buildConfidenceScore(best: StoryFrameAssessment, secondBestScore: number): number {
  const separation = best.score - secondBestScore;
  return clamp(Math.round(5 + separation / 2 + best.noveltyScore / 6), 0, 10);
}

function buildSelection(best: StoryFrameAssessment, secondBestScore: number, context: SelectionContext): StoryFrameSelection {
  const { frame } = best;
  const selectionReason = buildSelectionReason(best);
  const permissionStrength = `${frame.permission_strength}/10 - ${frame.permission_model}`;
  const noveltyScore = `${best.noveltyScore}/10`;

  return {
    frame_name: frame.frame_name,
    frame_type: frame.frame_type,
    psychological_function: frame.psychological_function,
    permission_model: frame.permission_model,
    host_role: frame.host_role,
    partner_role: frame.partner_role,
    opening_hook: frame.opening_hook,
    story_rules: frame.story_rules,
    escalation_logic: frame.escalation_logic,
    forbidden_elements: frame.forbidden_elements,
    retellable_alignment: describeRetellableAlignment(frame, context.actualRetellable),
    frame_confidence_score: buildConfidenceScore(best, secondBestScore),
    story_frame_debug: {
      selected_frame: frame.frame_name,
      selection_reason: selectionReason,
      matched_gap: best.matchedGap,
      matched_profile: best.matchedProfile,
      permission_model_strength: permissionStrength,
      novelty_score: noveltyScore
    }
  };
}

function selectFallbackFrame(context: SelectionContext): StoryFrameAssessment {
  const preferredFallbacks: StoryFrameName[] = context.isLongTerm
    ? ['Controlled Delay', 'Top Secret', 'Hidden Invitation']
    : ['Hidden Invitation', 'Secret Admirer', 'Controlled Delay'];

  for (const frameName of preferredFallbacks) {
    const frame = FRAME_LOOKUP.get(normalize(frameName));
    if (!frame) {
      continue;
    }

    const assessment = scoreStoryFrame(frame, context);
    if (!context.storyFrameHistory.some(past => normalize(past) === normalize(frame.frame_name))) {
      return { ...assessment, valid: true };
    }
  }

  const defaultFrame = FRAME_LOOKUP.get(normalize('Controlled Delay'));
  if (!defaultFrame) {
    throw new Error('Controlled Delay frame definition missing.');
  }

  return { ...scoreStoryFrame(defaultFrame, context), valid: true };
}

export function selectStoryFrame(
  coupleBrief: string,
  gapIntelligence: GapIntelligence,
  whyLayer: WhyLayer,
  intimacyProfile: IntimacyProfile,
  retellableMoment: unknown
): StoryFrameSelection {
  const context = buildSelectionContext(coupleBrief, gapIntelligence, whyLayer, intimacyProfile, retellableMoment);
  const assessments = FRAME_LIBRARY
    .map(frame => scoreStoryFrame(frame, context))
    .sort((left, right) => right.score - left.score);

  const validAssessments = assessments.filter(assessment => assessment.valid);
  const best = validAssessments[0] ?? selectFallbackFrame(context);
  const secondBestScore = validAssessments[1]?.score ?? assessments[1]?.score ?? Math.max(best.score - 2, 0);

  return buildSelection(best, secondBestScore, context);
}