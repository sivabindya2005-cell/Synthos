import { readFileSync } from "node:fs";
const html = readFileSync(new URL("SYNTHOS-India-comparison.html",import.meta.url),"utf8");
const input = readFileSync(new URL("synthetic.csv",import.meta.url),"utf8");
let checked = 0;
function ensure(test,description) {
  if(!test) throw Error(description);
  checked++;
}

async function simulate(protocol) {
  const controls = Object.fromEntries([...html.matchAll(/id="(\w+)"/g)].map(([,id])=>[id,{
    files:[], children:[], textContent:"",
    set value(v){if(v==="") this.files=[]},
    append(c){this.children.push(c)}, replaceChildren(){this.children=[]}
  }]));
  const events={};
  const root = {
    getElementById:id=>controls[id],
    createElement:()=>({children:[],append(c){this.children.push(c)}})
  };
  const src = html.split("<script>")[1].split("</script>")[0];
  ensure(!/\b(fetch|XMLHttpRequest|WebSocket|sendBeacon|localStorage|indexedDB|sessionStorage|innerHTML)\b/.test(src),"no network or storage calls");
  ensure(html.includes("connect-src 'none'") && !/<(?:script|img|link|iframe) [^>]*(?:src|href)=/i.test(html),"no external assets");
  new Function("document","window","location",src)(root,{addEventListener:(name,fn)=>events[name]=fn},{protocol});
  const {approved,file,demo,run,results,rows,json,msg}=controls;
  ensure(approved.disabled && run.disabled, "starts closed");
  demo.onclick();
  ensure(!results.hidden && rows.children.length===3 && JSON.parse(json.textContent).source==="synthetic","sample");
  if(protocol!=="file:"){
    ensure(approved.disabled && file.disabled && run.disabled,"hosted blocked");
    return;
  }
  ensure(!approved.disabled && file.disabled,"local approval pending");
  approved.checked=true;
  approved.onchange();
  ensure(!file.disabled && results.hidden,"approval clears example");
  const select = text => {file.files=[{size:1000,text}]; file.onchange()};
  const csv = input.replaceAll("000000000000000000000000","abcdefabcdefabcdefabcdef");
  select(async()=>csv);
  await run.onclick();
  ensure(!results.hidden && JSON.parse(json.textContent).source === "site","local result");
  ensure(!json.textContent.includes("abcdefabcdef"),"no keys");
  select(async()=>input);
  await run.onclick();
  ensure(results.hidden && !json.textContent && msg.textContent.includes("reserved"),"no stale report");
  let resolve;
  select(()=>new Promise(r=>{resolve=r}));
  const pending=run.onclick();
  events.pagehide();
  resolve(csv);
  await pending;
  ensure(results.hidden && !json.textContent && file.disabled,"cancel pending read");
}
await simulate("https:");
await simulate("file:");
console.log(checked+" offline page checks passed");
