(function(root){
  'use strict';
  const key = value => String(value ?? '').normalize('NFKC').toLocaleLowerCase('ru').replace(/[^\p{L}\p{N}]/gu,'');
  function queryProducts(products, filters={}) {
    const words=String(filters.q||'').trim().split(/\s+/).filter(Boolean).map(key);
    const items=products.filter(p=>(!filters.category||p.categories.includes(filters.category))&&(!filters.brand||p.brand===filters.brand)&&(!filters.stock||p.available)&&words.every(w=>key(p.article+' '+p.brand+' '+p.name).includes(w)));
    const sort=filters.sort||'available';
    items.sort((a,b)=>sort==='article'?a.article.localeCompare(b.article,'ru'):sort==='brand'?a.brand.localeCompare(b.brand,'ru')||a.name.localeCompare(b.name,'ru'):Number(b.available)-Number(a.available)||a.name.localeCompare(b.name,'ru'));
    const size=24,total=items.length,pages=Math.max(1,Math.ceil(total/size));
    const page=Math.min(pages,Math.max(1,Math.floor(Number(filters.page)||1)));
    return {items:items.slice((page-1)*size,page*size),total,pages,page,size};
  }
  function normalizeCart(raw,products){
    const ids=new Set(products.map(p=>p.id)),map=new Map();
    if(!Array.isArray(raw))return [];
    for(const item of raw){
      if(!item||!ids.has(item.id))continue;
      const n=Number(item.quantity);
      if(!Number.isFinite(n)||n<1)continue;
      map.set(item.id,Math.min(99,(map.get(item.id)||0)+Math.floor(n)));
    }
    return [...map].map(([id,quantity])=>({id,quantity}));
  }
  function restoreCartItem(current,removed,products){return normalizeCart([...current,removed],products)}
  function inVehicleYear(period,year){
    if(!Number(year))return true;
    if(Array.isArray(period))return period.includes(Number(year));
    const values=String(period||'').match(/\b(?:18|19|20)\d{2}\b/g);
    if(!values?.length)return false;
    return Number(year)>=Number(values[0])&&Number(year)<=Number(values[1]||new Date().getFullYear());
  }
  function vehicleYears(rows,current=new Date().getFullYear()){
    const years=new Set();
    for(const row of rows){if(Array.isArray(row.availableYears)){row.availableYears.filter(y=>y>=1886&&y<=current).forEach(y=>years.add(y));continue}const values=String(row.years||'').match(/\b(?:18|19|20)\d{2}\b/g);if(!values?.length)continue;for(let y=Math.max(1886,Number(values[0]));y<=Math.min(current,Number(values[1]||current));y++)years.add(y)}
    return [...years].sort((a,b)=>b-a);
  }
  function normalizeGarage(raw,cars){
    if(!Array.isArray(raw))return [];
    const out=[],seen=new Set();
    for(const value of raw){if(!value||typeof value!=='object')continue;const car=cars.find(c=>c.name===value.brand);if(!car?.models.some(m=>m.path===value.model)||!/^\d{1,9}$/.test(value.variant))continue;const year=String(value.year||'');if(year&&!/^(18|19|20)\d{2}$/.test(year))continue;const id=value.model+'|'+value.variant+'|'+year;if(seen.has(id))continue;seen.add(id);out.push({brand:car.name,model:value.model,variant:String(value.variant),year});if(out.length===4)break}
    return out;
  }
  const api={queryProducts,normalizeCart,restoreCartItem,key,inVehicleYear,vehicleYears,normalizeGarage};
  if(typeof module!=='undefined'&&module.exports)module.exports=api;
  else root.AKB_DOMAIN=api;
})(typeof window!=='undefined'?window:globalThis);
