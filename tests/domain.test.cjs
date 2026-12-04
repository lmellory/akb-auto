const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const vm=require('node:vm');
const mod={exports:{}};
const code=fs.readFileSync(path.resolve(__dirname,'../public/domain.js'),'utf8');
vm.runInThisContext(`(function(module,exports){${code}\n})`,'public/domain.js')(mod,mod.exports);
const {queryProducts,normalizeCart,restoreCartItem}=mod.exports;
const products=[
 {id:'a',article:'0 092 S40 080',brand:'BOSCH',name:'Аккумулятор 74 Ah',categories:['batteries'],available:true,price:null},
 {id:'b',article:'AB-12',brand:'SHELL',name:'Масло 5W-30',categories:['oils'],available:false,price:null}
];
test('article search ignores formatting and case',()=>assert.equal(queryProducts(products,{q:'0092s40080'}).items[0].id,'a'));
test('combined tokens and category filters use all conditions',()=>assert.equal(queryProducts(products,{q:'bosch 74',category:'batteries',stock:true}).total,1));
test('incompatible filters return recoverable empty page',()=>assert.deepEqual(queryProducts(products,{category:'oils',stock:true,page:999}),{items:[],total:0,pages:1,page:1,size:24}));
test('pagination clamps to the final available page',()=>{const all=Array.from({length:49},(_,i)=>({...products[0],id:String(i)}));const result=queryProducts(all,{page:999});assert.equal(result.page,3);assert.equal(result.items.length,1)});
test('cart rejects malformed rows, unknown products and invalid numbers',()=>assert.deepEqual(normalizeCart([null,{id:'x',quantity:2},{id:'a',quantity:-1},{id:'b',quantity:'NaN'}],products),[]));
test('cart aggregates duplicates, floors quantity and caps it',()=>assert.deepEqual(normalizeCart([{id:'a',quantity:2.8},{id:'a',quantity:100},{id:'b',quantity:'3'}],products),[{id:'a',quantity:99},{id:'b',quantity:3}]));
test('malformed storage payload is safe',()=>assert.deepEqual(normalizeCart({id:'a'},products),[]));
test('querying does not invent hidden prices or mutate original order',()=>{queryProducts(products,{sort:'brand'});assert.equal(products[0].id,'a');assert.equal(products[0].price,null)});
test('Undo restores removed item without discarding later additions or quantity edits',()=>assert.deepEqual(restoreCartItem([{id:'b',quantity:4}],{id:'a',quantity:2},products),[{id:'b',quantity:4},{id:'a',quantity:2}]));
test('Undo merges a removed quantity with an item added again afterwards',()=>assert.deepEqual(restoreCartItem([{id:'a',quantity:1}],{id:'a',quantity:2},products),[{id:'a',quantity:3}]));
