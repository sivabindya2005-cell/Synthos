import { compareCSV, header } from "./compare.mjs";
import { readFileSync } from "node:fs";
const fixture = readFileSync(new URL("synthetic.csv",import.meta.url),"utf8");
let n = 0;
function check(condition, message) {
  if (!condition) throw Error(message);
  n++;
}
function rejects(text, label, mode="synthetic") {
  let message = "";
  try { compareCSV(text, mode); } catch (e) {message=e.message}
  check(message && !message.includes("DO_NOT_ECHO"),label);
}
// Artificial reference values with a second, manual check of bias and direction.
// Male age 60, creatinine 1 mg/dL gives 86.16262078. Five references at
// 50 and five at 100 yield five false negatives below 60 and five P30 hits.
const simple = [header, ...Array.from({length:10},(_,i) =>
  String(i+1).padStart(32,"0")+",60,male,1,mg/dL,,"+(i<5?50:100)+",inulin")].join("\n");
const manual = compareCSV(simple,"synthetic").creatinine;
check(manual.meanBias===11.1626 && manual.medianBias===11.1626,"manual bias check");
check(manual.errorIQR===50 && manual.p30.percent===50,"manual IQR and P30");
check(manual.thresholds.below60.fn===5 && manual.thresholds.below60.tn===5,"manual threshold direction");
check(manual.thresholds.below15.sensitivity===null,"empty denominator");
const actual = compareCSV(fixture,"synthetic");
const full = actual.creatinine;
check(full.n === 12 && actual.missingCystatin === 2,"denominators");
check(full.medianBias === 4.435 && full.rmse === 13.3032, "sign and RMSE");
check(full.p30.events === 10 && full.p30.percent === 83.3333,"P30");
check(full.p30.wilson95Percent.join(",") === "55.1969,95.3035","Wilson interval");
check(actual.pairedCreatinine.p30.events === 8 && actual.pairedCombined.p30.events === 9,"paired subset");
check(actual.pairedCombined.medianBias === 3.8375,"combined bias");
check(actual.groups.female.cr.suppressed && actual.groups.female.cr.p30 === undefined,"small group");
const t = full.thresholds.below60;
check(t.tp===6 && t.tn===5 && t.fn===1 && t.fp===0,"below 60 confusion table");
const lines = fixture.trim().split(/\r?\n/);
check(compareCSV(lines.slice(0,10).join("\n"),"synthetic").creatinine.suppressed,"small overall sample");
check(!JSON.stringify(actual).includes(lines[1].split(",")[0]),"no row identifiers in report");
const mock = fixture.replaceAll("000000000000000000000000","abcdefabcdefabcdefabcdef");
const site = compareCSV(mock,"site");
check(site.source==="site" && site.creatinine.medianBias===4.435,"site path with synthetic records");
check(compareCSV("\uFEFF"+mock.replace(/\r?\n/g,"\r\n"),"site").total===12,"BOM and Windows newlines");
rejects(fixture,"reserved keys","site");
rejects(header+"\n","empty");
rejects(fixture+",DO_NOT_ECHO","extra field");
rejects(fixture.replace("age_years","DO_NOT_ECHO"),"header");
rejects(fixture+lines[1],"repeat");
rejects(fixture.replace(",60,",",17,"),"minor");
rejects(fixture.replace(",82,",",0,"),"zero reference");
rejects(fixture.replace(",82,",",1e5,"),"scientific notation");
rejects(fixture.replace("mg/dL","mg/L"),"unit");
rejects(fixture.replace("iohexol","estimated"),"invalid method");
rejects(fixture.replace("iohexol","inulin"),"mixed methods");
rejects(fixture.replace(",male,",",DO_NOT_ECHO,"),"sensitive field");
rejects(fixture,"unrecognised source","unknown");
console.log(n + " method comparison checks passed");
