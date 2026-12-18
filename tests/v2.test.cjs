// node --test tests/v2.test.cjs (Node 20+). 네트워크와 계정이 필요 없다.
const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),cp=require('node:child_process');
const read=f=>fs.readFileSync(path.join(__dirname,'..',f),'utf8').replaceAll('\r','');
const rules=import('data:text/javascript;base64,'+Buffer.from(read('work-rules.js')).toString('base64'));
const admin=read('admin.html'),index=read('index.html');
for(const name of ['index.html','admin.html','app.js','work-rules.js','sw.js'])test('문법 '+name,()=>{
 const file=read(name),input=name.endsWith('.html')?file.split('<script type="module">')[1].split('</script>')[0]:file;
 const check=cp.spawnSync(process.execPath,['--input-type=module','--check'],{input,encoding:'utf8'});assert.equal(check.status,0,check.stderr);
});
test('할 일 6건, 날짜 미정, 같은 제목의 일정, 완료, 범위 경계',async()=>{
 const {studentQueue}=await rules;const rows=Array.from({length:5},(_,i)=>({title:'동일',task_id:String(i),event_date:'2026-12-18'}));
 const q=studentQueue([...rows,{title:'동일',event_date:'2026-12-18'},{task_id:'late',event_date:'2027-01-08'},{task_id:'old',event_date:'2026-12-10'},{task_id:'done',event_date:'2026-12-18'}],[{task_id:'unknown'}],new Set(['done']),'2026-12-11','2027-01-07');
 assert.equal(q.rows.length,6);assert.deepEqual([...q.ids],['0','1','2','3','4','unknown']);assert.match(index,/student-task-toggle/);
});
test('동일 제목·날짜의 일정이 있어도 서로 다른 할 일 ID 유지',()=>{
 const a=index.indexOf('const seen = isCompany ?'),b=index.indexOf('tasksLoaded = true;',a);assert.ok(a>0&&b>a);
 const run=Function('all','tasks',`const undated=[],isCompany=false,weekAgoStr='2026-12-11';${index.slice(a,b)}return all`);
 const row={title:'제출',due_date:'2026-12-18'};const out=run([{title:'제출',event_date:row.due_date}],[{...row,id:'a'},{...row,id:'b'}]);assert.deepEqual(out.map(r=>r.task_id),[undefined,'a','b']);
});
const labels={short:'출결',absence:'휴가·출장',chat:'답할 글',due:'일정 마감',field:'평가·면담',uv:'가입 도움 요청'};
const zeros=Object.fromEntries(Object.keys(labels).map(k=>[k,0]));
for(const status of ['조회 실패','조회 중','미조회','자료 없음'])test('0건과 구분: '+status,async()=>{const {workSummary}=await rules;const result=workSummary(labels,{...zeros,absence:null},{absence:status});assert.equal(result.total,null);assert.equal(result.message,status+': 휴가·출장');assert.equal(result.pending,status==='조회 중')});
test('전체 조회 성공 시에만 합계 확정',async()=>{const {workSummary}=await rules;assert.equal(workSummary(labels,zeros,{}).total,0);assert.equal(workSummary(labels,{...zeros,chat:4,due:2},{}).total,6)});
const source=(a,b)=>{let i=admin.indexOf(a),j=admin.indexOf(b,i);assert.ok(i>=0&&j>i,a);return admin.slice(i,j)};
const routes=source('const TAB_KEYS =','function renderSubnav');const init=source('initPickers(); coInfoLoad();',"\n    }\n    $('loginBtn')");
for(const [hash,extra] of Object.entries({dash:[],notice:['nLoad','plLoad','loadAttOptions'],attn:['attnLoad'],calendar:['cLoad','tkLoad','ojLoad','ouLoad'],chat:[],members:['regLoad'],settings:['lLoad'],recruit:['rcLoad'],invalid:[]}))test('최초 진입 #'+hash,async()=>{
 const calls=[],names='dashLoad initPickers coInfoLoad chLoad uvLoad nLoad plLoad loadAttOptions attnLoad cLoad tkLoad ojLoad ouLoad regLoad lLoad rcLoad'.split(' ');
 const run=Function('location','document',...names,`${routes}\nfunction showTab(k){TAB_LOAD[k]()}\n${init}`);run({hash:'#'+hash},{querySelector:()=>null},...names.map(n=>async()=>{calls.push(n)}));await Promise.resolve();assert.deepEqual(calls.sort(),['dashLoad','initPickers','coInfoLoad','chLoad','uvLoad',...extra].sort());
});
test('공통 규칙 모듈 캐시 및 삭제 경로 점검',()=>{assert.ok(read('sw.js').includes("'./work-rules.js'"));assert.doesNotMatch(admin,/dashTasksLoad|tpNudge|d-tp-list|이달의 확인 업무/)});
