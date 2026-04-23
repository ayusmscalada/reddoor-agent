import { runExperience } from '../src/vera/engine';
import { scoreExperience } from '../src/utils/scoring';
import * as fs from 'fs';
import * as path from 'path';

async function dumpTwo() {
  const cases = ['case1_balanced', 'case2_desire_gap'];
  
  const dumpData = [];
  for (const caseId of cases) {
    const experience: any = await runExperience(caseId);
    const { hostLetter, partnerLetter, debug } = experience;
    
    const scores = await scoreExperience(
      hostLetter,
      partnerLetter,
      debug.gap_intelligence,
      debug.why_layer
    );
    
    // Push output
    dumpData.push({
      caseId,
      scores,
      hostLetter,
      partnerLetter
    });
  }
  fs.writeFileSync(path.join(__dirname, '..', 'output_dump.json'), JSON.stringify(dumpData, null, 2));
}

dumpTwo().catch(console.error);
