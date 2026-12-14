import { review, version } from './engine.js';

const form = document.querySelector("form");
const result = document.getElementById("result");
const field = id => document.getElementById(id);
const examples = {
  stable: {age: 60, sex: "male", scr: 1, scrUnit: "mg/dL", prior: 88.4, priorUnit: "µmol/L", hours: 72, acr: 12, acrUnit: "mg/g", cys: 1},
  rise: {age: 65, sex: "female", scr: 1.3, scrUnit: "mg/dL", prior: 1, priorUnit: "mg/dL", hours: 48},
  boundary: {age: 54, sex: "female", scr: 1.4, scrUnit: "mg/dL", acr: 3, acrUnit: "mg/mmol"}
};

function line(tag, content) {
  const node = document.createElement(tag);
  node.textContent = content;
  result.append(node);
}
function clearReview() {
  result.replaceChildren();
  result.className = "";
  line("h2", "Review pending");
  line("p", "Check the current inputs and confirm the fictional case to run a new review.");
}
function changed(e) {
  clearReview();
  if (e.target !== field("synthetic")) field("synthetic").checked = false;
}
form.addEventListener("input", changed);
form.addEventListener("change", changed);
form.addEventListener("reset", clearReview);
window.addEventListener("pageshow", () => form.reset());
window.addEventListener("pagehide", () => form.reset());
for (const button of document.querySelectorAll("[data-case]")) {
  button.addEventListener("click", () => {
    form.reset();
    const key = button.dataset.case;
    field("context").value = key === "rise" ? "unstable" : "stable";
    for (const [id, value] of Object.entries(examples[key])) field(id).value = String(value);
    field("age").focus();
  });
}

function read(id) {
  const el = field(id);
  if (el.validity.badInput) throw new Error("Correct the numeric entry for " + el.labels[0].textContent + ".");
  return el.value === "" ? null : el.valueAsNumber;
}

form.addEventListener("submit", event => {
  event.preventDefault();
  result.replaceChildren();
  try {
    const data = {
      use: field("synthetic").checked ? "synthetic" : "",
      age: read("age"), sex: field("sex").value, context: field("context").value,
      scr: read("scr"), scrUnit: field("scrUnit").value, cys: read("cys"),
      prior: read("prior"), priorUnit: field("priorUnit").value, hours: read("hours"),
      acr: read("acr"), acrUnit: field("acrUnit").value
    };
    if (data.acrUnit && data.acr == null) throw new Error("Provide the urine ACR or clear its unit.");
    if (data.priorUnit && data.prior == null) throw new Error("Provide prior creatinine and timing or clear its unit.");
    const r = review(data);
    result.className = r.status;
    line("small", "SYNTHETIC CASE  /  " + version);
    if (r.status === "withheld") {
      line("h2", "Estimate withheld");
      r.reasons.forEach(reason => line("strong", reason));
    } else {
      line("h2", r.combined == null ? "Creatinine eGFR" : "Creatinine + cystatin C eGFR");
      line("output", r.estimate.toFixed(1));
      line("span", "mL/min/1.73 m²");
      line("h3", r.G + "   ·   " + (r.A ?? "ACR unavailable"));
      line("p", "Creatinine " + r.mg.toFixed(3) + " mg/dL. G category uses the unrounded result.");
      if (r.combined != null) line("p", "Creatinine alone gives " + r.cr.toFixed(1) + " mL/min/1.73 m².");
    }
    if (r.change) {
      line("p", "Creatinine change over " + r.change.hours + " h was " +
        (r.change.delta > 0 ? "+" : "") + r.change.delta.toFixed(3) + " mg/dL (" +
        r.change.ratio.toFixed(3) + "× prior).");
    }
    r.notes.forEach(note => line("p", note));
  } catch (error) {
    result.replaceChildren();
    result.className = "withheld";
    line("h2", "No result");
    line("p", error.message);
  }
  result.focus();
});
form.querySelector("button[type=submit]").disabled = false;
