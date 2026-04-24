# REDDoor AI Engine — Vera v2

> **Vera** is a multi-pass emotional intelligence system that engineers real-world couple experiences. It does not generate "date ideas." It orchestrates outcomes — engineering anticipation, asymmetry, and a single unforgettable peak moment, delivered across a controlled timeline.

---

## 🧠 Engine Architecture

Vera runs a sequential intelligence pipeline. Each pass feeds into the next. Nothing is generated randomly.

```
Pass 1   → Couple Brief (raw data synthesis)
Pass 1.5 → Intimacy Profiling (Explorer / Nurturer / Performer / Architect)
Pass 2   → Narrative Role Assignment (ARCHITECT / RECEIVER)
Pass 3   → Gap Intelligence (emotional + physical + desire mismatch)
Pass 4   → WHY Engine (emotional motivation before mechanic selection)
Pass 5   → Retellable Moment Selector (deterministic — not LLM guessing)
Pass 6   → Mechanic Selection (builds toward the selected peak)
Pass 6.5 → Simulation + Rewrite Loop (3-pass feasibility check)
Pass 6.6 → Timing Engine (temporal arc: Pre → Prep → Live → Post)
Pass 6.7 → Resilience Engine (fallbacks, triggers, degradation tiers)
Pass 7   → Full Writing Pipeline (7-stage quality gate)
Pass 8   → Scoring (9 dimensions, telemetry output)
```

---

## 🔑 Key Intelligence Layers

### 1. Gap Intelligence
Analyzes the specific mismatch between the host and partner across 7 dimensions:
`emotional_gap`, `physical_gap`, `desire_mismatch`, `initiation_pattern`, `risk_zone`, `opportunity_zone`, `hidden_tension`

### 2. WHY Engine
Defines *why* each mechanic must happen before *what* it is. Host and partner motivations are defined independently, then used to anchor all downstream generation.

### 3. Retellable Moment Selector (`retellableSelector.ts`)
Deterministic decision tree — not random. Selects the exact psychological mechanism for the experience's peak based on:
- **Emotional gap severity** → artifact, delay
- **Physical gap severity** → interrupt, location_shift, choice
- **Long-term relationship** → timing_twist, already_there, third_party
- **Band level** → high-risk mechanics suppressed below band 5
- **Intimacy profile** → Explorer/Nurturer/Performer/Architect each map to distinct moment types
- **Anti-repetition** → same template is never used in consecutive experiences

Available moment types: `artifact | interrupt | location_shift | third_party | reveal | delay | choice | timing_twist | already_there`

### 4. Writing Pipeline — 7 Stages (`engine.ts → runFullWritingPipeline`)
```
Stage 1 → Generate structured draft (4-phase: Opening / Prep / Live / Morning After)
Stage 2 → Structure validation (4 phases, timing anchors, story reasons present)
Stage 3 → Emotional Sharpening (kills abstraction, adds behavioral specificity, micro-behaviors)
Stage 4 → Voice Enforcement (Host = Architect tone / Partner = Receiver tone)
Stage 5 → Tension Density Check (each phase must have unresolved element + curiosity trigger)
Stage 6 → Hard Rejection Gate (no AI narration, no generic phrases, no over-informed partner)
Stage 7 → Output approved
```

### 5. Timing Engine (`timingEngine.ts`)
Converts the mechanic plan into a **timed, unfolding experience arc**:
- **Pre-phase**: 1–3 low-information anticipation signals sent to partner before anything begins
- **Prep-phase**: host logistics tiered across `t-24h → t-6h → t-1h`
- **Live-phase**: strict beat ordering — `setup → silence → trigger → silence → PEAK → post_peak_silence`
- **Post-phase**: 1–2 morning-after directives, deliberate and minimal

**Silence Engine**: auto-enforces ≥ 40% silence in the live phase. Silence windows are injected if below threshold.

**Anticipation Curve Validator**: verifies tension builds correctly, peak falls at 50–90% of total arc, and no back-to-back instructions exist.

### 6. Resilience Engine (`resilienceEngine.ts`)
Makes experiences survive real-world imperfect execution:
- **Per-event fallbacks**: `primary → fallback_1 → fallback_2 → minimum_viable_version`
- **Retellable Moment Protection**: 3 layers — primary execution → alternate mechanic → zero-prop last-resort action
- **Adaptation Triggers**: explicit `if/then` for delay, skipped steps, failed reservation, early arrival, uncooperative third party
- **Graceful Degradation**: full / reduced / minimum tiers — minimum is always achievable with zero prep

### 7. Scoring System (`scoring.ts`)
9-dimension telemetry output:

| Dimension | Weight | What it measures |
|---|---|---|
| `retellable_alignment` | 25% | Peak moment lands and pays off the gap |
| `emotional_precision` | 10% | Zero abstraction — only observable behaviors |
| `voice_authority` | 10% | Host controls, partner is pulled |
| `tension_density` | 10% | Unresolved elements in every phase |
| `desire_building` | 10% | Forward pull, anticipation |
| `personalization` | 10% | Couple-specific, not templated |
| `emotional_depth` | 10% | Psychologically resonant |
| `novelty` | 10% | Fresh, not cliché |
| `coherence` | 5% | Narrative flow |

---

## ⚙️ Setup

### 1. Clone and install
```bash
git clone <repo-url>
cd automation_layer_task
npm install
```

### 2. Configure environment
Copy the example file and add your API key(s):
```bash
cp .env.example .env
```

Open `.env` and fill in:
```env
# Required: at least one of these
OPENROUTER_API_KEY=sk-or-v1-your-key-here
OPENAI_API_KEY=sk-your-key-here

# Optional: override default models
OPENROUTER_MODEL=openai/gpt-4o
OPENAI_MODEL=gpt-4o

# Optional: database
DATABASE_URL=postgresql://user:password@localhost:5432/reddoor
```

**Provider priority**: OpenRouter is used if `OPENROUTER_API_KEY` is present. Falls back to OpenAI otherwise.

> ⚠️ **Free-tier models (e.g. Gemini via OpenRouter) will hit rate limits** due to the volume of sequential API calls in the 8-pass pipeline. Use a funded OpenRouter key or a paid OpenAI key.

---

## 🚀 Running the Engine

### Full batch test harness (recommended)
Runs 5 couple profiles × 3 loops = 15 full generations with scoring and debug output:
```bash
npx ts-node scripts/testEngine.ts
```
Output written to `simulation_runs.json`.

### Quick 2-case dump (fast debug)
Generates and scores `case1_balanced` and `case2_desire_gap`:
```bash
npx ts-node scripts/dumpTwo.ts
```
Output written to `output_dump.json`.

---

## 📊 Reading the Output

Each result in `simulation_runs.json` includes:

```json
{
  "hostLetter": "...",
  "partnerLetter": "...",
  "scores": {
    "personalization": 8,
    "emotional_depth": 7,
    "retellable_alignment": 9,
    "emotional_precision": 8,
    "voice_authority": 7,
    "tension_density": 8,
    "total": 8.1,
    "fail_reasons": [],
    "strong_points": ["retellable moment pays off gap precisely"],
    "would_this_feel_designed_for_them": true,
    "human_rating": null
  },
  "debug": {
    "retellable_selection": {
      "chosen_type": "timing_twist",
      "reason": "...",
      "matched_gap": "...",
      "matched_profile": "architect"
    },
    "timeline_debug": {
      "timeline_type": "multi_day",
      "anticipation_score": 9,
      "silence_ratio": 0.52,
      "peak_position": 0.73,
      "pacing_quality": "strong"
    },
    "resilience_debug": {
      "resilience_score": 8,
      "failure_points": [],
      "fallback_coverage": 0.86,
      "retellable_protected": true
    }
  }
}
```

### Your Role as Human Reviewer
The AI scores itself — but the product standard is human. After running:

1. Read the `hostLetter` and `partnerLetter` end to end.
2. Fill in `"human_rating"` with your own 0–10 score.
3. Pay special attention to `"would_this_feel_designed_for_them"` — if the AI says `true` but it felt generic to you, the scoring prompt needs recalibration.
4. Track `fail_reasons` across runs to identify systematic weaknesses.

---

## 📁 File Map

```
src/vera/
  engine.ts              — Main orchestrator (all passes)
  prompts.ts             — All LLM system prompts (structured + validators)
  mechanics.ts           — Mechanic selection + ExperiencePlan types
  gapIntelligence.ts     — Host/partner gap analysis
  whyEngine.ts           — Emotional motivation layer
  intimacyProfile.ts     — Profile inference (Explorer/Nurturer/Performer/Architect)
  retellableSelector.ts  — Deterministic peak moment selector
  timingEngine.ts        — Temporal orchestration (timeline + silence + curve)
  resilienceEngine.ts    — Fallbacks, triggers, degradation tiers
  emotionalSharpening.ts — Abstraction removal + tension density check
  voiceEngine.ts         — Host/partner voice enforcement
  memory.ts              — Couple history + mechanic avoid list

src/utils/
  ai.ts                  — OpenRouter / OpenAI unified provider
  scoring.ts             — 9-dimension telemetry scoring

scripts/
  testEngine.ts          — Full 15-case batch harness
  dumpTwo.ts             — Quick 2-case debug dump
```
