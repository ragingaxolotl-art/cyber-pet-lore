import assert from 'node:assert/strict';
import fs from 'node:fs';
import {analyzeEnglish} from '../site/translator/english.mjs';
const a=JSON.parse(fs.readFileSync(new URL('../site/translator/data/index.json',import.meta.url)));
let count=0;
for(const text of ['Nora is angry.','Is the child angry?','The angry child waited.','Nora feels angry.']){
 const term=analyzeEnglish(text,a).term_coverage.find(t=>t.term==='angry');
 assert.equal(term.status,'canonical',text);assert.equal(term.matches[0].target_id,'CMP:cb08e472d5553618f3c93a4b',text);assert.equal(term.recommended_sense_id,term.matches[0].sense_id);count++;
}
for(const word of ['angered','mad','annoyed','frustrated'])for(const text of [`Nora is ${word}.`,`The ${word} child waited.`,`Is the child ${word}?`]){
 const term=analyzeEnglish(text,a).term_coverage.find(t=>t.term===word);assert.equal(term.status,'documented_gap',text);assert.equal(term.matches[0].route,'gap',text);count++;
}
for(const text of ['Nora angered Mira.','Mira was angered by Nora.']){
 const term=analyzeEnglish(text,a).term_coverage.find(t=>t.term==='angered');assert.equal(term.status,'canonical',text);assert.equal(term.matches[0].target_id,'CMP:51775eb8e0e1b2d768d7820d');count++;
}
// Independently constructed homonym: the rule cannot depend on the word angry.
const synthetic={...a,senses:[...a.senses,{sense_id:'TEST:adj',lemma:'glimmered',surface_forms:['glimmered'],part_of_speech:'adjective',route:'compound',target_id:'CMP:cb08e472d5553618f3c93a4b',definition:'A defined test descriptor.',sense_key:'test_adj'}, {sense_id:'TEST:old-gap',lemma:'glimmered',surface_forms:['glimmered'],part_of_speech:'adjective',route:'gap',definition:'An earlier, broader unavailable test sense.',sense_key:'test_gap'}]};
for(const text of ['Nora is glimmered.','The glimmered child waited.']){
 const term=analyzeEnglish(text,synthetic).term_coverage.find(t=>t.term==='glimmered');assert.equal(term.status,'canonical');assert.equal(term.matches[0].sense_id,'TEST:adj');count++;
}
for(const text of ['I am angry.','Is the child angry?']){
 const result=analyzeEnglish(text,a);
 assert.equal(result.candidates[0].target_id,'CMP:cb08e472d5553618f3c93a4b');
 assert(result.candidates.some(candidate=>candidate.sense_id==='GSE:024'&&candidate.route==='gap'));
 assert.equal(result.decision.auto_resolution_allowed,false,'A ranked word meaning does not bind a whole sentence.');
}

console.log(`PASS ${count} contextual word choices and two sentence candidate checks; broader gaps remain available and unimplemented neighboring meanings stay unresolved.`);
