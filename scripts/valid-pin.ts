// Dev helper: prints a valid witness PIN for a game code (other than the one given).
// npx tsx scripts/valid-pin.ts 7K2F-QX9M-4TB [pinToAvoid]
import { decodeGameCode } from '../engine/gameCode';
import { drawPin } from '../engine/witness';

const r = decodeGameCode(process.argv[2] ?? '');
if (!r.ok) {
  console.error('Not a valid game code:', r.error);
  process.exit(1);
}
console.log(drawPin(r.config, Math.random, process.argv[3]));
