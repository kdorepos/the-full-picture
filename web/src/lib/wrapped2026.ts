// Build-time only. Keep the actual rankings and bids in the episode records.
// Join on TMDb IDs so punctuation changes (Behemoth!) don't create extra films.
import january from '../data/episodes/the-2026-movie-auction.json';
import july from '../data/episodes/the-2026-movie-auction-returns.json';
import march from '../data/episodes/the-best-movies-of-the-year-so-far-plus-15-we-missed.json';
import december from '../data/episodes/the-top-five-movies-of-2026.json';
import lastYear from '../data/episodes/the-top-five-movies-of-2025.json';

type Movie = { id:number; title:string; poster:string | null; year:number | null };
type Episode = {
  tmdb:Record<string, Movie | null>;
  segments:{ kind:string; heading?:string; films?:{title:string}[] }[];
};

function film(ep: Episode, title: string) {
  const movie = ep.tmdb[title];
  if (!movie?.id) throw new Error('Missing Wrapped movie ID for ' + title);
  return movie;
}

function list(ep: Episode, name: string) {
  const picks = ep.segments.find(s => s.kind === 'topfive' && s.heading?.startsWith(name))?.films;
  if (picks?.length !== 5) throw new Error('Missing Top Five for ' + name);
  return picks.map(p => film(ep, p.title));
}

export const panel = ['Sean Fennessey', 'Amanda Dobbins', 'Chris Ryan', 'Adam Nayman'].map(name => ({
  name, first:name.split(' ')[0], picks:list(december, name),
}));
export const spring = [list(march,'Sean'), list(march,'Amanda')];
export const crPicks = [list(lastYear,'Chris')[0], panel[2].picks[0]];

export const lots = [january, july].flatMap(ep => ep.segments[0].slates.flatMap(slate =>
  slate.picks.map(p => ({
    ...film(ep, p.title), price:p.price, buyer:slate.host.split(' ')[0],
  }))
)).sort((a,b) => b.price - a.price || a.title.localeCompare(b.title));

export const watchlist = [...new Map(panel.flatMap(p => p.picks).map(movie => [movie.id,movie])).values()]
  .sort((a,b) => a.title.localeCompare(b.title));

if (watchlist.length !== 18 || new Set(lots.map(l => l.id)).size !== 30) {
  throw new Error('Recheck the Wrapped lists against the episode records');
}
