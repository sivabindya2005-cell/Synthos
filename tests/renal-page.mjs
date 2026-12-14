// Verify the page event handlers in a small simulated DOM without browser dependencies.
import { readFileSync } from "node:fs";
import { review, version } from "../public/kidney-review/engine.js";

const html = readFileSync(new URL("../public/kidney-review/index.html", import.meta.url), "utf8");
const page = readFileSync(new URL("../public/kidney-review/page.js", import.meta.url), "utf8");
const engine = readFileSync(new URL("../public/kidney-review/engine.js", import.meta.url), "utf8");
let n = 0;
function verify(value, description) {
  if (!value) throw Error(description);
  n++;
}
verify(html.includes("connect-src 'none'") && html.includes("form-action 'none'"), "local-only content policy");
verify(!/\b(fetch|XMLHttpRequest|WebSocket|sendBeacon|localStorage|sessionStorage|indexedDB|document\.cookie|innerHTML)\b/.test(page + engine), "no external requests, raw HTML or storage APIs");
verify(!/<(?:img|script|link|iframe)\b[^>]*(?:src|href)=["']https?:/i.test(html), "no external assets");
verify(!/\sname=/.test(html.split("<form")[1].split("</form>")[0]), "no serializable form fields");

const events = {};
const listeners = {};
let lines = [];
const show = str => lines.some(item => item.includes(str));
const controls = Object.fromEntries([...html.matchAll(/id="(\w+)"/g)].map(([,id]) =>
  [id,{ value:"", validity:{}, get valueAsNumber(){return Number(this.value)}, focus(){} }]));
controls.result = {replaceChildren(){lines=[]},append(node){lines.push(node.textContent)},focus(){}};
const exampleButtons = [...html.matchAll(/data-case="(\w+)"/g)].map(([,key]) => ({
  dataset: { case:key }, addEventListener(type,fn){ this[type]=fn }
}));
const submit = {disabled:true};
const mockForm = {
  addEventListener(type,fn){events[type]=fn},
  querySelector(){return submit},
  reset(){
    for (const el of Object.values(controls)) {el.value=""; el.checked=false}
    events.reset();
  }
};
const mockDocument = {querySelector(){return mockForm},querySelectorAll(){return exampleButtons},
  getElementById(id){return controls[id]},createElement(){return {}}};
const mockWindow = {addEventListener(type,fn){listeners[type]=fn}};
const execute = new Function("document","window","review","version",page.replace(/^import .*$/m,""));
execute(mockDocument,mockWindow,review,version);
const submitForm = () => events.submit({preventDefault(){}});
verify(!submit.disabled, "submit enabled after load");
for(const button of exampleButtons) {
  button.click();
  submitForm();
  verify(show("No result"), "synthetic acknowledgement required");
  controls.synthetic.checked=true;
  submitForm();
  const key=button.dataset.case;
  if(key==="rise") verify(show("Estimate withheld") && show("Possible acute") && !show("mL/min/"),"acute hold");
  if(key==="stable") verify(show("84.8") && show("G2") && show("A1"),"stable combined");
  if(key==="boundary") verify(show("44.7") && show("G3b") && show("A2"), "boundary case");
  events.input({target:controls.scr});
  verify(!controls.synthetic.checked && show("pending") && !show("mL/min/"),"stale result removed");
}
listeners.pagehide();
verify(!controls.scr.value && show("pending"),"clear on exit");
console.log(n+" review page and isolation checks passed");
