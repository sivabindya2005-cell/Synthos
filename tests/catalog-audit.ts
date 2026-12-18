import fs from 'node:fs'
import {ALL_DRUGS} from '../src/data/drugs/index.ts'
import assert from 'node:assert/strict'
assert.equal(new Set(ALL_DRUGS.map(x=>x.id)).size,ALL_DRUGS.length)
const report=ALL_DRUGS.map(x=>({
 name:x.genericName, status:'Unverified', references:x.clinicalTrialsReferences.length,
 doi:x.clinicalTrialsReferences.filter(r=>r.doi&&/^10\.\d{4,9}\//.test(r.doi)).length,
 halfLife:x.pkParameters.halfLife,volume:x.pkParameters.volumeOfDistribution,
 timeUnit:/\b(h|hr|hrs|hours?|days?|min|minutes?)\b/i.test(x.pkParameters.halfLife),
 volumeUnit:/\b(m?l|liters?)\b/i.test(x.pkParameters.volumeOfDistribution)
}))
console.log({total:report.length,noReferences:report.filter(r=>!r.references).length,noDoi:report.filter(r=>!r.doi).length,flaggedUnits:report.filter(r=>!r.timeUnit||!r.volumeUnit).length})
if(process.argv[2])fs.writeFileSync(process.argv[2],JSON.stringify(report,null,2))
