const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('fs'),{groups}=require('./admin-navigation.js');
test('five groups preserve every existing feature shortcut without duplication',()=>{
 assert.deepEqual(groups.map(g=>g.id),['home','booking','customers','sales','more']);
 const routes=groups.flatMap(g=>(g.items||[]).map(i=>i[0]));
 const expected=['calendar','all','pending','confirmed','changes','attendance','manual','crm','members','payments','expenses','insights','reviews','settings','overview'];
 assert.deepEqual([...routes].sort(),expected.sort());assert.equal(new Set(routes).size,routes.length);
});
test('customer navigation retains every existing action plus self-service links',()=>{
 const html=fs.readFileSync('index.html','utf8'),nav=html.match(/<nav aria-label="전체 메뉴"[\s\S]*?<\/nav>/)[0];
 for(const action of ['home','care','booking','mybooking','first','faq','reviews','map','qr','app','phone','sms'])assert(nav.includes("mainMenuAction('"+action+"')"));
 const bottom=html.match(/<nav id="lumianBottomNav"[\s\S]*?<\/nav>/)[0];assert.equal((bottom.match(/<button\b/g)||[]).length,5);
});
