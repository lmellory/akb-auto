import test from 'node:test';
import assert from 'node:assert/strict';
import {readTecdocSelection,tecdocPath,categoryTrail,childCategories,formatGeneration,partPhotos} from './tecdoc';
test('online selection survives share links and rejects invalid page or vehicle type',()=>{
 const selection=readTecdocSelection('#/tecdoc?type=PC&mfa_id=5&ms_id=4955&gen_id=26581&str_id=100259&page=2');
 assert.equal(selection.gen_id,'26581');assert.equal(selection.page,2);assert.deepEqual(readTecdocSelection('#'+tecdocPath(selection)),selection);
 assert.equal(readTecdocSelection('#/tecdoc?type=wrong&page=Infinity&part=evil').type,'PC');assert.equal(readTecdocSelection('#/tecdoc?page=Infinity').page,1);
});
test('category drill-down handles roots, leaves, search and malformed cycles',()=>{
 const rows=[{STR_ID:1,PARENT_ID:null,NAME:'Root'},{STR_ID:2,PARENT_ID:1,NAME:'Oil'},{STR_ID:3,PARENT_ID:2,NAME:'Filter'}];
 assert.equal(childCategories(rows,'').length,1);assert.equal(childCategories(rows,'2')[0].NAME,'Filter');assert.equal(categoryTrail(rows,'3').length,3);
 assert.ok(categoryTrail([{STR_ID:1,PARENT_ID:1,NAME:'Cycle'}],'1').length<=1);
});
test('generation labels disambiguate engines and photos never invent product imagery',()=>{
 assert.match(formatGeneration({NAME:'1.4 TFSI',POWER_PS_FROM:125,ENG_CODES:[{ENG_CODE:'CAXC'}]}),/125.*CAXC/);
 assert.deepEqual(partPhotos({IMAGES:[]}),[]);assert.deepEqual(partPhotos({IMAGES:['https://cdn.tecdoc.site/parts/img/x.webp']}),['https://cdn.tecdoc.site/parts/img/x.webp']);
});

import {
  findQuickServiceCategories,
  garageCarToTecdocSelection,
  rankSearchResults,
} from './tecdoc';
test('exact requested article and brand precede related replacements returned by provider',()=>{
 const rows=[{ART_ID:1,SUP_BRAND:'MANN-FILTER',ART_ARTICLE_NR:'W 7056'},{ART_ID:2,SUP_BRAND:'MANN-FILTER',ART_ARTICLE_NR:'W 7030'},{ART_ID:3,SUP_BRAND:'OTHER',ART_ARTICLE_NR:'W7030'}];
 assert.deepEqual(rankSearchResults(rows,'W7030','MANN-FILTER').map(r=>r.ART_ID),[2,3,1]);assert.equal(rows[0].ART_ID,1);
});
test('garageCarToTecdocSelection maps garage car ids and findQuickServiceCategories prioritizes service leaves',()=>{
 const selection=garageCarToTecdocSelection(
  {id:'1',brand:'AUDI',modelName:'80',modelPath:'/tecdoc/model/1/0/AUDI-80/',year:'1993',variantId:'1394',variantName:'1.6'},
  [{name:'AUDI',path:'/tecdoc/car/5/0/AUDI',models:[]}],
 );
 assert.equal(selection.mfa_id,'5');assert.equal(selection.ms_id,'1');assert.equal(selection.gen_id,'1394');assert.equal(selection.year,'1993');
 const leaves=findQuickServiceCategories([
  {STR_ID:10,PARENT_ID:null,NAME:'Фильтры'},
  {STR_ID:11,PARENT_ID:10,NAME:'Топливный фильтр'},
  {STR_ID:12,PARENT_ID:10,NAME:'Масляный фильтр'},
 ]);
 assert.equal(leaves[0].STR_ID,12);
});
