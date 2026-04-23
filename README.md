# REDDoor AI Engine — Local Testing & Calibration Guide

Welcome to the REDDoor Engine Calibration Suite. The framework has been successfully upgraded from basic mechanical generation into a full emotional intelligence pipeline (featuring the Gap Intelligence pass and the WHY Engine).

To prove the intelligence layers consistently output "Reston-level" narratives rather than templated scripts, you must run the **Test Harness**. This suite repeatedly spins up distinct archetypal couple profiles, evaluates them against a rigid quality rubric, and logs exact failure states.

## ⚠️ Prerequisites: OpenRouter Configuration

The intelligent evaluation matrix and logic gates require powerful reasoning models. The engine is wired to use **OpenRouter** natively (specifically mapping to `gpt-4o-mini` and `gpt-4o-2024-08-06`).

**Important Note on API Errors:**
If you execute the script and receive a `status: 402 Insufficient balance or total limit` error, your OpenRouter key has run out of funds. This engine relies heavily on recursive simulation logic; it requires a funded key.

### Step 1: Set Up Your Key
1. Retrieve an active/funded API key from your [OpenRouter Dashboard](https://openrouter.ai/keys).
2. Create a file named `.env` in the root directory of this project (if it doesn't already exist).
3. Paste the following line, replacing the placeholder with your actual key:
```env
OPENROUTER_API_KEY=sk-or-v1-your-real-funded-api-key-here
```

---

## 🚀 Running The Calibration Harness

There are two primary ways to run tests natively from your terminal without spinning up the backend server structure.

### 1. The Full Batch Harness (Recommended)
This runs the full suite iteratively. It will execute 3 loops (Baseline, Consistency Check, and Generalization test) against all 5 core couples:
- `case1_balanced`
- `case2_desire_gap`
- `case3_low_band_partner`
- `case4_high_novelty`
- `case5_long_term`

**To Run:**
```bash
npx ts-node scripts/testEngine.ts
```

*Note: This runs synchronously and may take a few minutes as it recursively generates, simulates, rewrites, and scores dual stories over the 15 combinations.*

**Outputs:**
When completed, look for `simulation_runs.json` in the root context.

### 2. The Quick Dump Module (Testing/Debugging)
If you want to quickly generate and score just the first two test cases without waiting for an exhaustive batch matrix, run the dump tool. It evaluates `case1_balanced` and `case2_desire_gap` and generates an immediate JSON dump.

**To Run:**
```bash
npx ts-node scripts/dumpTwo.ts
```

**Outputs:**
When completed, look for `output_dump.json`.

---

## 📊 How To Read The Output (Calibrating "Vera")

Inside your output files (`simulation_runs.json`), you will see the generated output along with a strict telemetry scoring object:

```json
{
  "scores": {
    "personalization": 8,
    "emotional_depth": 7,
    "novelty": 6,
    "coherence": 9,
    "desire_building": 8,
    "total": 7.7,
    "fail_reasons": ["mechanics feel disconnected from emotional arc"],
    "strong_points": ["clear WHY grounding"],
    "would_this_feel_designed_for_them": true
  },
  "human_rating": null
}
```

### Your Job as the Human Reviewer:
The AI evaluates its own responses, but **the core product standard is humans**.

Read the outputs, then manually fill in the `"human_rating"` property with your own 0-10 grade. 
- If the AI scored it an 8 but it felt utterly sterile to you, the system requires a prompt calibration.
- Do not let the `total` score mislead you. Pay intense attention to `"would_this_feel_designed_for_them"`.

Once you identify the recurring `fail_reasons` and successfully calibrate the output against your own intuition, the engine will be ready for Phase 3 (Anticipation & Prep Layer).
