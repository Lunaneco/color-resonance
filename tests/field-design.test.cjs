const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const game=vm.createContext({BOARDS:{},FREE_STAGES:{},SIDE_QUESTS:{},RESTORATION_STAGES:{}});
vm.runInContext(fs.readFileSync(path.join(__dirname,'../js/regions.js'),'utf8'),game);
const regions=vm.runInContext('Regions',game);
test('Each country has its own footprint, traversable landform and usable hazard pattern',()=>{
 const footprints=new Set();
 for(const [region,f] of Object.entries(regions.FIELDS)){
   footprints.add(f.cols+'x'+f.rows);
   for(const [i,raw] of regions.STAGES[region].entries()){
     const id=raw.replace('*','');
     const c=game.BOARDS[id]={id};regions.decorate();
     assert.equal(c.cols,f.cols);assert.equal(c.rows,f.rows);
     const shape=Array.from({length:c.rows*c.cols},(_,n)=>regions.landform(region,Math.floor(n/c.cols),n%c.cols,c.rows,c.cols));
     assert(shape.some(Boolean),region);
     for(const p of shape.filter(Boolean))assert(p[1]>=0&&p[1]<=2);
     for(const size of [[8,8],[c.rows,c.cols],[14,14]]){
       const tiles=regions.gimmickLayout(region,id,...size);
       assert(tiles.length>0,region+'/'+i);
       assert.equal(new Set(tiles.map(t=>t.r+','+t.c)).size,tiles.length);
       for(const t of tiles)assert(t.r>=1&&t.r<size[0]-1&&t.c>=1&&t.c<size[1]-1);
     }
   }
 }
 assert.equal(footprints.size,6);
 const camp=game.BOARDS.camp_port={id:'camp_port',region:'sea',cols:16,rows:9,layout:{}};
 const intro=game.BOARDS.cove={id:'cove',tutorial:[{}],cols:8,rows:8};
 regions.decorate();assert.deepEqual([camp.cols,camp.rows],[16,9]);assert.deepEqual([intro.cols,intro.rows],[8,8]);
});
