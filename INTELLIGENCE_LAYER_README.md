# Intelligence Layer README

Vera now includes a higher-order intelligence layer that turns a couple's emotional gap into a specific real-world experience.

This layer does three things:
- identifies what each person actually needs
- selects the right story frame for the gap
- turns the frame into a timed, retellable experience with different realities for host and partner

## What Was Added

### Story Frame Engine
The system now chooses a psychological container before it writes anything. In the canonical demo, that frame is `Controlled Delay`.

### Gap Intelligence and WHY
The engine separates the host need from the partner need, then uses that mismatch to decide what kind of experience should exist in the first place.

### Retellable Moment Selection
The peak moment is selected deterministically from the gap, profile, and story frame. The system does not guess the climax after the fact.

### Mechanics, Timing, and Resilience
The selected frame is converted into a real sequence with prep, live beats, silence windows, and a morning-after follow-up. The experience is also protected against skipped steps and execution drift.

### Memory
The system remembers prior story frames and retellable patterns so it does not repeat the same move over and over.

### Founder Demo Layer
The canonical demo now has a presentation layer for external audiences:
- `demo_founder_view.md`
- `demo_founder_summary.json`

These are the first things a founder, investor, or client should read.

## How To Use It

### 1. Generate the canonical experience
```bash
npx ts-node scripts/generateDemoExperience.ts
```

This produces the polished demo experience artifacts.

### 2. Compare two candidates when needed
```bash
npx ts-node scripts/compareDemoCandidates.ts
```

Use this when you want to compare a second candidate against the current canonical version and keep the stronger one.

### 3. Read the right output for the right audience
- `demo_experience_output.json` for the machine-readable canonical experience
- `demo_readable_output.md` for the polished narrative demo
- `demo_founder_view.md` for the under-60-second product explanation
- `demo_founder_summary.json` for structured pitch copy

### 4. Follow the intelligence flow
The core order is:

brief -> profile -> gap -> why -> story frame -> retellable -> mechanics -> timing -> writing

### 5. Start from the orchestrator if you are extending the system
The main entrypoint is `src/vera/engine.ts`.

If you are modifying the intelligence layer, preserve the order of the passes and keep the story frame selected before retellable selection, mechanics, and timing.

## What This Is For

This layer is for turning couple data into a specific emotional experience.

It is not generic romance content.
It is a controlled, asymmetric experience that gives each person a different reality and makes the moment retellable.

## Quick Rule

If the output does not make the relationship gap feel intentional, the intelligence layer is not doing its job.