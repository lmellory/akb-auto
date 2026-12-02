const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const {inVehicleYear,vehicleYears,normalizeGarage}=require('../public/domain.js');
test('year selection includes endpoints and open production periods',()=>{
 assert.equal(inVehicleYear('04.1966 - 07.1977',1966),true);
 assert.equal(inVehicleYear('04.1966 - 07.1977',1978),false);
 assert.equal(inVehicleYear('11.2010 -',2026),true);
 assert.equal(inVehicleYear('11.2010 -',2009),false);
 assert.equal(inVehicleYear('',2026),false);
 assert.equal(inVehicleYear('',0),true);
});
test('years are deduplicated, bounded and descending',()=>assert.deepEqual(vehicleYears([{years:'01.2023 - 12.2024'},{years:'01.2024 -'}],2026),[2026,2025,2024,2023]));
test('garage validates model identity and bounds local saved selections',()=>{
 const cars=[{name:'BMW',models:[{path:'/tecdoc/model/5114/0/BMW-1/'}]}];
 const row={brand:'BMW',model:'/tecdoc/model/5114/0/BMW-1/',variant:'58963',year:'2011'};
 assert.deepEqual(normalizeGarage([row,row,{...row,brand:'X'},null],cars),[row]);
 assert.deepEqual(normalizeGarage({},cars),[]);
 assert.equal(normalizeGarage(Array.from({length:5},(_,i)=>({...row,variant:String(i+1)})),cars).length,4);
});
test('model filtering honours exact variant years including date discrepancies',()=>{
 assert.equal(inVehicleYear([2011,2013,2014],2014),true);
 assert.equal(inVehicleYear([2011,2013,2014],2012),false);
 assert.deepEqual(vehicleYears([{availableYears:[2011,2013,2014]}],2026),[2014,2013,2011]);
});
const sandbox={window:{}};vm.runInNewContext(fs.readFileSync(path.join(__dirname,'../public/data.js'),'utf8'),sandbox);const data=sandbox.window.AKB_DATA;
test('import covers every model and variant with local, parseable payloads',()=>{
 const ids=new Set(data.cars.flatMap(c=>c.models.map(m=>m.path.split('/')[3])));let variants=0;
 for(const id of ids){const payload=JSON.parse(fs.readFileSync(path.join(__dirname,'../public/assets/vehicles',id+'.json'),'utf8'));assert.equal(payload.id,id);assert.ok(Array.isArray(payload.variants));for(const v of payload.variants){assert.match(v.id,/^\d+$/);assert.ok(v.name&&v.motor&&v.years)}variants+=payload.variants.length}
 assert.equal(ids.size,5805);assert.equal(variants,37489);assert.equal(data.sourceCounts.variants,variants);
 assert.equal(new Set(data.cars.map(c=>c.name)).size,data.cars.length);
});
test('conflicting model date ranges do not hide Nissan or Toyota variants',()=>{
 for(const [brand,id,year,variant]of [['NISSAN','4083',2005,'17685'],['TOYOTA','7274',2000,'125579']]){const model=data.cars.find(c=>c.name===brand).models.find(m=>m.path.split('/')[3]===id);assert.equal(inVehicleYear(model.availableYears,year),true);const p=JSON.parse(fs.readFileSync(path.join(__dirname,'../public/assets/vehicles',id+'.json'),'utf8'));assert.equal(inVehicleYear(p.variants.find(v=>v.id===variant).years,year),true)}
});
test('customer shell has no redesign banner, provenance attribution or catalogue fallback links',()=>{
 const app=fs.readFileSync(path.join(__dirname,'../public/app.js'),'utf8'),index=fs.readFileSync(path.join(__dirname,'../public/index.html'),'utf8'),pwa=fs.readFileSync(path.join(__dirname,'../public/pwa.js'),'utf8');
 assert.doesNotMatch(index,/concept-bar|портфолио|редизайн|оригинальн/i);
 assert.doesNotMatch(app+pwa,/akb\.md|портфолио|концепт|оригинального сайта|данные оригинала|демо-корзина/i);
});
