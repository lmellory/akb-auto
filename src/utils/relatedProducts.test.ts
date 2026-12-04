import test from 'node:test';
import assert from 'node:assert/strict';
import { selectRelatedProducts } from './relatedProducts';
import { enrichProduct } from './productParser';

const battery = (id: string, ah: number, tech = 'AGM') => enrichProduct({id,article:id,brand:'BOSCH',name:`акб ${ah} AH 850A ${tech} BOSCH`,quantity:'1',available:true,categories:['batteries'],price:null},{});
test('95Ah AGM suggestions exclude motorcycles and prefer nearby matching technology',()=>{
  const current=battery('main',95);
  const picks=selectRelatedProducts(current,[battery('moto',9),battery('far',200),battery('near',100),battery('std',95,'STD'),current]);
  assert.equal(picks[0]?.id,'near');
  assert.ok(!picks.some(p=>['moto','far','main'].includes(p.id)));
});
test('oil suggestions require the same viscosity; unrelated categories are excluded',()=>{
  const oil=(id:string,viscosity:string)=>enrichProduct({id,article:id,brand:'SHELL',name:`Масло ${viscosity} 4L`,quantity:'1',available:true,categories:['oils'],price:null},{});
  assert.deepEqual(selectRelatedProducts(oil('a','5W-30'),[oil('b','10W-40'),oil('c','5W-30'),battery('bat',95)]).map(p=>p.id),['c']);
});
