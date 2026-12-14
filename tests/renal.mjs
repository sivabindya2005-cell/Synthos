import { review, gCategory, albuminCategory } from '../public/kidney-review/engine.js';

let count = 0;
function check(ok, name) {
  if (!ok) throw Error("Failed: " + name);
  count++;
}
function near(actual, expected, name) {
  check(Math.abs(actual - expected) < 0.0001, name);
}
const base = {use:"synthetic", age:60, sex:"male", scr:1, scrUnit:"mg/dL", context:"stable"};
const run = overrides => review({...base, ...overrides});
function rejected(overrides) {
  let rejected = false;
  try { run(overrides); } catch { rejected = true; }
  check(rejected, "invalid inputs " + JSON.stringify(overrides));
}

for (const bad of [{use:"patient"}, {use:null}, {age:17}, {age:60.5}, {age:121}, {age:null},
  {sex:""}, {scrUnit:"mmol/L"}, {scrUnit:""}, {scr:0}, {scr:NaN}, {scr:Infinity}, {scr:"1.1"},
  {scr:88.4}, {scr:1,scrUnit:"µmol/L"}, {cys:-1}, {cys:0}, {acr:-1,acrUnit:"mg/g"},
  {acr:15}, {acr:10,acrUnit:"mg/L"}, {prior:1,priorUnit:"mg/dL"}, {hours:14},
  {prior:1,hours:0,priorUnit:"mg/dL"}, {prior:1,hours:12}, {context:""}]) rejected(bad);

for (const context of ["unstable", "unknown", "dialysis", "pregnancy", "atypical"]) {
  const result = run({context});
  check(result.status === "withheld" && !("estimate" in result) && !("G" in result), context);
}
for (const [v,g] of [[14.99,"G5"],[15,"G4"],[29.99,"G4"],[30,"G3b"],[44.99,"G3b"],
  [45,"G3a"],[59.99,"G3a"],[60,"G2"],[89.99,"G2"],[90,"G1"]]) check(gCategory(v) === g, "G at "+v);
for (const [unit,lo,hi] of [["mg/g",30,300],["mg/mmol",3,30]]) {
  for (const [v,a] of [[0,"A1"],[lo-0.01,"A1"],[lo,"A2"],[hi,"A2"],[hi+0.01,"A3"]]) {
    check(albuminCategory(v,unit) === a, "ACR at "+v+" "+unit);
  }
}
check(run({}).A === null && run({}).change === null, "missing data stay missing");
near(run({scr:88.4,scrUnit:"µmol/L"}).cr, run({}).cr, "unit equivalence");

// Fixed numerical regression vectors. These do not measure agreement with measured GFR.
for (const [age,sex,scr,cys,cr,both] of [
  [60,"male",1,1,86.16262,84.76608], [60,"female",1,1,64.49500,71.19899],
  [45,"female",0.6,0.65,112.73472,120.60929], [42,"male",0.7,0.75,117.97980,121.29065]
]) {
  near(run({age,sex,scr}).estimate, cr, "creatinine " + age + sex);
  near(run({age,sex,scr,cys}).estimate, both, "combined " + age + sex);
}
const edge = run({age:54,sex:"female",scr:1.4});
check(edge.G === "G3b" && Math.round(edge.estimate) === 45, "classify before rounding");
const discordant = run({cys:2});
check(discordant.notes.some(s => s.includes("different G")), "discordance visible");
const paired = {prior:1,priorUnit:"mg/dL"};
for (const [scr,hours,stop] of [[1.3,48,true],[1.2997,48,false],[1.2999,48,true],[1.3,48.01,false],
  [1.5,168,true],[1.49999,168,false],[1.5,168.01,false],[0.7,48,true]]) {
  const r = run({...paired,scr,hours});
  check((r.status === "withheld") === stop, "acute threshold " + scr + "/" + hours);
}
check(run({...paired,scr:114.92,scrUnit:"µmol/L",hours:48}).status === "withheld", "mixed-unit acute change");
check(run({prior:88.4,priorUnit:"µmol/L",hours:12}).change.delta === 0, "prior conversion");
check(run({prior:100,priorUnit:"µmol/L",scr:126.5,scrUnit:"µmol/L",hours:48}).status === "withheld", "SI acute change at 26.5");
// Cross-check the compact min/max equations with their piecewise form in log space.
// This is a mathematical consistency check, not independent clinical validation.
for (const sex of ["male", "female"]) {
  const f = sex === "female";
  const k = f ? 0.7 : 0.9;
  for (const age of [18, 32, 57, 83, 96]) {
    for (const scr of [0.45, 0.7, 0.9, 1.3, 2.7, 7.5]) {
      const lnCr = Math.log(scr / k);
      const crWeight = scr > k ? -1.2 : f ? -0.241 : -0.302;
      const expectedCr = Math.exp(Math.log(f ? 142 * 1.012 : 142) +
        age * Math.log(0.9938) + lnCr * crWeight);
      near(run({age,sex,scr}).cr, expectedCr, "piecewise creatinine");
      for (const cys of [0.45,0.8,1.15,2.1,4.2]) {
        const weight = scr > k ? -0.544 : f ? -0.219 : -0.144;
        const expectedBoth = Math.exp(Math.log(f ? 135 * 0.963 : 135) +
          age * Math.log(0.9961) + lnCr * weight +
          Math.log(cys / 0.8) * (cys > 0.8 ? -0.778 : -0.323));
        near(run({age,sex,scr,cys}).combined, expectedBoth, "piecewise combined");
      }
    }
  }
}
for (const [prior, priorUnit, scr, scrUnit] of [
  [88.4,"µmol/L",114.9,"µmol/L"],[1,"mg/dL",114.9,"µmol/L"],
  [88.4,"µmol/L",114.9/88.4,"mg/dL"],[1,"mg/dL",114.9/88.4,"mg/dL"]
]) {
  const pair = {prior,priorUnit,scr,scrUnit};
  const r = run({...pair,hours:48});
  check(r.status === "withheld" && !("estimate" in r), "hold in either unit");
  check(run({...pair,hours:49}).status === "estimated", "48-hour absolute threshold scope");
}
console.log(count + " renal review checks passed");
