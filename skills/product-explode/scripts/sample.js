import { readFileSync } from 'node:fs';
import { plan } from './timeline.js';

const [file, ...times] = process.argv.slice(2);
if (!file || !times.length) throw Error('Usage: node scripts/sample.js config.json seconds...');
const shot = plan(JSON.parse(readFileSync(file, 'utf8')));
const samples = times.map(Number).map(seconds => ({seconds, parts: shot.at(seconds)}));
console.log(JSON.stringify({settledFrame: shot.settled, samples}, null, 2));
