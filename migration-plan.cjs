// Offline migration planner. Never connects to Firebase or writes the input.
const fs=require('node:fs');
const grid=require('./reservation-grid.js');
function plan(db){
 const patch={},errors=[];
 const occupancy=db.occupancy||{};
 const claimed=new Map();
 for(const [date,slots] of Object.entries(occupancy))for(const [cell,id] of Object.entries(slots||{}))claimed.set(date+'/'+cell,id);
 for(const [id,b] of Object.entries(db.bookings||{})){
 try{
 if(!b||typeof b!=='object')throw Error('invalid booking');
 if(b.status==='cancelled')continue;
 if(b.status&& !['pending','confirmed'].includes(b.status))throw Error('unknown status');
 const normalized={...b,year:Number(b.year),month:Number(b.month),day:Number(b.day),duration:Number(b.duration||String(b.program||'').match(/\|\s*(\d+)분\s*\|/)?.[1]),status:b.status||'confirmed'};
 const p=grid.buildCreatePatch(id,normalized);
 for(const [path,value] of Object.entries(p)){
 if(path.startsWith('occupancy/')){
 const k=path.slice(10);
 if(claimed.has(k)&&claimed.get(k)!==id)throw Error('overlapping reservation: '+k);
 claimed.set(k,id);
 }
 patch[path]=value;
 }
 }catch(e){errors.push({id,reason:e.message})}
 }
 return {errors,patch:errors.length?null:patch};
}
module.exports=plan;
if(require.main===module){
 const input=process.argv[2],output=process.argv[3];
 if(!input||!output||input===output)throw Error('Usage: node migration-plan.cjs backup.json new-patch.json');
 const result=plan(JSON.parse(fs.readFileSync(input,'utf8')));
 if(result.errors.length){console.error(JSON.stringify(result.errors,null,2));process.exitCode=1;}
 else{fs.writeFileSync(output,JSON.stringify(result.patch,null,2),{flag:'wx',mode:0o600});console.log('Offline plan created; no Firebase changes made.');}
}
