import { runExperience } from '../src/vera/engine';
import { scoreExperience } from '../src/utils/scoring';
import * as fs from 'fs';
import * as path from 'path';

const TEST_CASES = [
  'case1_balanced',
  'case2_desire_gap',
  'case3_low_band_partner',
  'case4_high_novelty',
  'case5_long_term'
];

async function runTestHarness() {
  console.log("🚀 Starting REDDoor Test Harness...");
  
  const results = [];

  const rounds = [
    { name: "Round 1 - Baseline", suffix: "" },
    { name: "Round 2 - Consistency", suffix: "" },
    { name: "Round 3 - Generalization", suffix: "_variation" } // variation simulated via case fallback
  ];

  for (const round of rounds) {
    console.log(`\n\n=== ${round.name} ===`);
    
    for (const caseId of TEST_CASES) {
      const activeCaseId = `${caseId}${round.suffix}`;
      console.log(`--- Executing Simulation for: ${activeCaseId} ---`);
      
      try {
        const experience: any = await runExperience(caseId); // Using the core caseId as underlying mock
        const { hostLetter, partnerLetter, debug } = experience;
        
        const scores = await scoreExperience(
          hostLetter,
          partnerLetter,
          debug.gap_intelligence,
          debug.why_layer
        );
        
        console.log(`✅ Case ${activeCaseId} Generated. Score: ${scores.total} | Feels Designed: ${scores.would_this_feel_designed_for_them}`);

        results.push({
          round: round.name,
          case_id: activeCaseId,
          scores,
          gap_intelligence: debug.gap_intelligence,
          why_layer: debug.why_layer,
          human_rating: null,
          host_letter: hostLetter,
          partner_letter: partnerLetter
        });

      } catch (error: any) {
        console.error(`❌ Case ${activeCaseId} Failed:`, error.message);
        results.push({ round: round.name, case_id: activeCaseId, error: error.message });
      }
    }
  }

  // Write Dump file
  const outPath = path.join(__dirname, '..', 'simulation_runs.json');
  fs.writeFileSync(outPath, JSON.stringify(results, null, 2));
  
  console.log(`\n\n🎉 Test Harness Complete! Saved to ${outPath}`);
  console.log("👉 REMINDER: Do not implement hard thresholds until human_rating calibrations are recorded.");
}

// Execute
runTestHarness().catch(console.error);
