export interface TecdocSelection {
  type: string; mfa_id: string; ms_id: string; gen_id: string; str_id: string;
  year: string; q: string; brand: string; part: string; page: number;
}
export type TecdocRow = Record<string, any>;
const ids = ['mfa_id','ms_id','gen_id','str_id','part'] as const;
export function readTecdocSelection(hash: string): TecdocSelection {
  const params = new URLSearchParams(hash.split('?')[1] || '');
  const result: TecdocSelection = {type:'PC',mfa_id:'',ms_id:'',gen_id:'',str_id:'',year:'',q:'',brand:'',part:'',page:1};
  if (['PC','CV','Motorcycle'].includes(params.get('type') || '')) result.type = params.get('type')!;
  for (const key of ids) if (/^[1-9]\d{0,9}$/.test(params.get(key) || '')) result[key] = params.get(key)!;
  const year = Number(params.get('year'));
  if (year >= 1900 && year <= new Date().getFullYear()+1) result.year = String(Math.floor(year));
  const page = Number(params.get('page')); if (Number.isInteger(page) && page > 0 && page <= 500) result.page = page;
  result.q = (params.get('q') || '').slice(0,80); result.brand = (params.get('brand') || '').slice(0,80);
  return result;
}
export function tecdocPath(selection: TecdocSelection) {
  const query = new URLSearchParams();
  for (const [key,value] of Object.entries(selection)) if (value && !(key === 'page' && value === 1)) query.set(key,String(value));
  return '/tecdoc' + (query.size ? '?' + query : '');
}
export function childCategories(rows: TecdocRow[], parent: string) {
  return rows.filter(row => String(row.PARENT_ID || '') === parent);
}
export function categoryTrail(rows: TecdocRow[], id: string) {
  const seen = new Set<string>(), trail: TecdocRow[] = [];
  while (id && !seen.has(id)) {
    seen.add(id); const item = rows.find(row => String(row.STR_ID) === id); if (!item) break;
    trail.unshift(item); id = String(item.PARENT_ID || '');
  }
  return trail;
}
export function formatGeneration(row: TecdocRow) {
  const codes = Array.isArray(row.ENG_CODES) ? row.ENG_CODES.map((c:TecdocRow)=>c.ENG_CODE).filter(Boolean).join(', ') : '';
  return [row.NAME, row.POWER_PS_FROM ? row.POWER_PS_FROM+' л.с.' : '', row.FUEL, codes, [row.DATE_START?.slice(0,4),row.DATE_END?.slice(0,4) || 'н.в.'].filter(Boolean).join('–')].filter(Boolean).join(' · ');
}
export function partPhotos(row: TecdocRow): string[] {
  return Array.isArray(row.IMAGES) ? row.IMAGES.filter((s:unknown):s is string=>typeof s==='string' && s.startsWith('https://cdn.tecdoc.site/')) : [];
}
export function rankSearchResults(rows: TecdocRow[], article: string, brand: string) {
  const key = (value: unknown) => String(value || '').toUpperCase().replace(/[^\p{L}\p{N}]/gu,'');
  const score = (row: TecdocRow) => key(row.ART_ARTICLE_NR) === key(article) ? (brand && key(row.SUP_BRAND) !== key(brand) ? 1 : 0) : (brand && key(row.SUP_BRAND) === key(brand) ? 2 : 3);
  return [...rows].sort((a,b)=>score(a)-score(b));
}
