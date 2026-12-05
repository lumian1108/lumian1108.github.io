const {test}=require('node:test'),assert=require('node:assert/strict'),E=require('./admin-expense-core.js');
test('expense validation rejects invalid dates, future dates, invalid amount and unknown category',()=>{
 const e={date:'2026-12-05',category:'임대료',amount:100,description:'월세'};
 assert.equal(E.validateExpense(e,'2026-12-05'),true);
 for(const patch of [{date:'2026-12-06'},{date:'2026-02-30'},{amount:0},{amount:-1},{amount:1.5},{amount:100000001},{category:'unknown'},{description:' '}])assert.equal(E.validateExpense({...e,...patch},'2026-12-05'),false);
});
test('monthly calculation excludes voided expenses, does not alter any records or include other sales',()=>{
 const e={date:'2026-12-05',category:'임대료',amount:100,description:'월세'};
 const payments={p:{date:'2026-12-01',amount:500},q:{date:'2026-11-30',amount:999},bad:{date:'2026-12-01',amount:-1}};
 const expenses={a:e,b:{...e,amount:200},c:{...e,date:'2026-11-30'}};const voids={b:{reason:'정정'}};
 const before=JSON.stringify({payments,expenses,voids});
 const t=E.totals(payments,expenses,voids,'2026-12');assert.equal(t.revenue,500);assert.equal(t.spent,100);assert.equal(t.net,400);assert.equal(t.rows.length,2);assert.equal(JSON.stringify({payments,expenses,voids}),before);
});
