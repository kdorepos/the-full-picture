import { mentionIndex } from '../../lib/mentionIndex.js';
import { runtimeSeconds } from '../../data/wrapped-2026.json';

// Load the index only when a reader opens the poster maker.
export function GET() {
  const rows = mentionIndex().films
    .filter(f => f.id && f.mentions.some(m => Object.hasOwn(runtimeSeconds, m.date)))
    .map(({id, title, year}) => ({id, title, year}));
  return new Response(JSON.stringify(rows), { headers:{'Content-Type':'application/json'} });
}
