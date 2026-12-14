const el = id => document.getElementById(id);
let ready = false;
let revision = 0;
let resultSource = "";
el("header").textContent = header;

function clearReport() {
  revision++;
  resultSource = "";
  el("results").hidden = true;
  el("rows").replaceChildren();
  for (const id of ["json","title","summary","msg"]) el(id).textContent = "";
}
function setAvailability() {
  el("approved").disabled = !ready || location.protocol !== "file:";
  el("file").disabled = el("approved").disabled || !el("approved").checked;
  el("run").disabled = el("file").disabled || !el("file").files.length;
}
function reset() {
  clearReport();
  el("file").value = "";
  el("approved").checked = false;
  setAvailability();
}
function show(data) {
  resultSource = data.source;
  el("title").textContent = data.source === "synthetic" ? "Synthetic check only · no patient evidence" : "Hospital comparison · pending interpretation";
  el("summary").textContent = data.version + " · " + data.method + " · " + data.total + " observations · " + data.missingCystatin + " missing cystatin C";
  const entries = [["Creatinine, all",data.creatinine],["Creatinine, paired",data.pairedCreatinine],["Combined, paired",data.pairedCombined]];
  for (const [label, s] of entries) {
    const row = document.createElement("tr");
    const metrics = s.suppressed ? ["—","—","—","—"] : [s.medianBias.toFixed(2),s.rmse.toFixed(2),
      s.p30.percent.toFixed(1)+"% ("+s.p30.wilson95Percent.map(v=>v.toFixed(1)).join("–")+")",
      s.categoryAgreement.percent.toFixed(1)+"%"];
    for (const value of [label,s.n,...metrics]) {
      const cell = document.createElement("td");
      cell.textContent = String(value);
      row.append(cell);
    }
    el("rows").append(row);
  }
  el("json").textContent = JSON.stringify(data,null,2);
  el("results").hidden = false;
}
el("demo").onclick = () => {
  ready = false;
  reset();
  try {
    const s = compareCSV(syntheticCSV,"synthetic");
    if (s.total !== 12 || s.creatinine.p30.events !== 10 || s.creatinine.medianBias !== 4.435 ||
        s.pairedCombined.n !== 10 || s.pairedCombined.p30.events !== 9 ||
        s.creatinine.thresholds.below60.fn !== 1) throw Error();
    ready = true;
    show(s);
    el("check").textContent = location.protocol === "file:" ? "Synthetic check passed. Site analysis requires separate approval." : "Synthetic check passed. Open a saved local copy to enable site evaluation.";
  } catch {
    ready = false;
    el("check").textContent = "Installation check failed. Stop and verify the release.";
  }
  setAvailability();
};
el("clear").onclick = reset;
el("approved").onchange = () => {
  clearReport();
  el("file").value = "";
  setAvailability();
};
el("file").onchange = () => {clearReport(); setAvailability();};
el("run").onclick = async () => {
  clearReport();
  setAvailability();
  if (el("run").disabled) return;
  const task = revision;
  const file = el("file").files[0];
  el("run").disabled = true;
  try {
    if (file.size > 10000000) throw Error("File exceeds 10 MB.");
    const csv = await file.text();
    if (task !== revision) return;
    const data = compareCSV(csv,"site");
    show(data);
  } catch(e) {
    if (task === revision) el("msg").textContent = e?.name === "Error" ? e.message : "File read failed.";
  } finally {
    if (task === revision) {
      el("file").value = "";
      setAvailability();
    }
  }
};
el("save").onclick = () => {
  if (!resultSource || el("results").hidden) return;
  const blob = new Blob([el("json").textContent],{type:"application/json"});
  const link = document.createElement("a");
  const url = URL.createObjectURL(blob);
  link.href = url;
  link.download = "synthos-"+version+"-"+resultSource+".json";
  link.click();
  setTimeout(()=>URL.revokeObjectURL(url),1000);
};
window.addEventListener("pagehide",reset);
window.addEventListener("pageshow",reset);
reset();