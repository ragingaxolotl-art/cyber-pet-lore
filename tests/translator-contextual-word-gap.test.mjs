import assert from 'node:assert/strict';
import fs from 'node:fs';
import {analyzeEnglish} from '../site/translator/english.mjs';
const authority=JSON.parse(fs.readFileSync(new URL('../site/translator/data/index.json',import.meta.url)));
// A synthetic homonym verifies the rule independently of the new fear words.
const data={...authority,senses:[...authority.senses,
 {sense_id:'TEST:verb',lemma:'glimmer',surface_forms:['glimmer','glimmered'],part_of_speech:'verb',sense_key:'test_glimmer_action',route:'atom',target_id:'MIN:111',definition:'A test verb reading with a target.'},
 {sense_id:'TEST:adjective-gap',lemma:'glimmered',surface_forms:['glimmered'],part_of_speech:'adjective',sense_key:'test_glimmer_description',route:'gap',definition:'An unavailable test description.'}]};
let checks=0;
for(const word of ['scared','frightened','glimmered']){
 for(const text of [`I am ${word}.`,`The pet is ${word}.`,`Nora is not ${word}.`,`Is the pet ${word}?`,`The ${word} child waited.`,`Nora feels ${word}.`]){
  const term=analyzeEnglish(text,data).term_coverage.find(t=>t.term===word);assert(term,text);
  assert.equal(term.status,'documented_gap',text);assert.equal(term.semantic_kind,'descriptor',text);
  assert.equal(term.matches[0].route,'gap',text);assert.equal(term.recommended_sense_id,term.matches[0].sense_id);checks++;
 }
 for(const text of [`Nora ${word} Mira.`,`The child was ${word} by Nora.`,`The child is being ${word} by Nora.`]){
  const term=analyzeEnglish(text,data).term_coverage.find(t=>t.term===word);assert.equal(term.status,'canonical',text);checks++;
 }
 const repeated=analyzeEnglish(`Nora ${word} Mira and the child is ${word}.`,data).term_coverage.filter(t=>t.term===word);
 assert.deepEqual(repeated.map(t=>t.status),['canonical','documented_gap']);checks++;
}
for(const word of ['happy','sad','tired','afraid','fearful','closed']){
 const term=analyzeEnglish('Nora is '+word+'.',data).term_coverage.find(t=>t.term===word);assert.equal(term.status,'canonical',word);checks++;
}
console.log(`PASS ${checks} word-context contrasts; a verb homonym cannot claim an unavailable adjective meaning, and existing states and explicit-agent passives remain discoverable.`);
