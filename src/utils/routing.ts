import type { CatalogFilters } from '../types/akb';
export function readFilters(hash: string): CatalogFilters {
 const q = new URLSearchParams(hash.split('?')[1] || '');
 const allowed: Record<string,string[]> = {sort:['default','brand','article','capacity_asc','capacity_desc'],capacityBucket:['moto','45-55','60-65','70-80','90-110','120+'],polarity:['direct','reverse'],technology:['STD','AGM','EFB','GEL'],oilGroup:['0W','5W-30','5W-40','10W-40','trans','other']};
 const result: Record<string,string|number> = {q:q.get('q')||'',brand:q.get('brand')||'',sort:'default',capacityBucket:'',polarity:'',technology:'',oilGroup:'',oilVolume:'',page:1};
 for(const [key,values] of Object.entries(allowed)){const value=q.get(key);if(value && values.includes(value))result[key]=value;}
 const page=Number(q.get('page'));if(Number.isFinite(page)&&page>=1)result.page=Math.floor(page);
 const volume=Number(q.get('oilVolume'));if(Number.isFinite(volume)&&volume>0)result.oilVolume=String(volume);
 return result as CatalogFilters;
}
export function catalogPath(category: string,filters: CatalogFilters): string {
 const q=new URLSearchParams();
 for(const key of ['q','brand','sort','capacityBucket','polarity','technology','oilGroup','oilVolume','page'] as const){const v=filters[key];if(v && v!=='default' && !(key==='page'&&v===1))q.set(key,String(v));}
 return '/catalog'+(category?'/'+encodeURIComponent(category):'')+(q.size?'?'+q:'');
}
