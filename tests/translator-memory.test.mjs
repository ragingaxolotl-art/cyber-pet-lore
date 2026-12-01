import assert from 'node:assert/strict';
import fs from 'node:fs';
import {createHash} from 'node:crypto';
import {storyReading} from '../site/translator/story_readings.mjs';
import {scoreStory,decodeStoryMidi} from '../site/translator/story_music.mjs';
import {compactChordMidi,expandChordMidi} from '../site/translator/compact_chords.mjs';
import {scoreSongText} from '../site/translator/song_lines.mjs';
import {encodeName} from '../site/translator/names.mjs';
const a=JSON.parse(fs.readFileSync(new URL('../site/translator/data/index.json',import.meta.url)));
const hash=bytes=>createHash('sha256').update(bytes).digest('hex');
const legacy=JSON.parse(fs.readFileSync(new URL('./retained_memory_legacy_2026_11_30.json',import.meta.url)));
for(const row of legacy.cases){
 const {midi}=await scoreStory(storyReading(row.text,a,{answers:row.answers}),a);
 assert.equal(hash(midi),row.melody_sha256,row.text);
 assert.equal(hash(compactChordMidi(midi,a.atoms)),row.chords_sha256,row.text);
 assert.deepEqual(decodeStoryMidi(midi,a.atoms),row.meaning,row.text);
}
assert.equal(legacy.cases.length,24);
let cases=0;
async function hear(text,{scopes=[],state=1,act='assertion',q=null,negative=false,answers={}}={}){
 const input=text+' ['+state+']',choices={retrieval0:'retained',...answers};
 const plan=storyReading(input,a,{answers:choices});assert(plan?.events,input+' '+JSON.stringify(plan));
 const scored=await scoreStory(plan,a),m=decodeStoryMidi(scored.midi,a.atoms),e=m.events[0];
 assert.equal(e.predicate,'MIN:010');assert.deepEqual(e.scopes,scopes);assert.equal(e.quantifier,q);assert.equal(e.negated_quantifier,negative);
 assert.deepEqual(e.arguments.map(v=>[v.role,v.entity]),[['experiencer',0],['target',1]]);
 assert.equal(m.runtime_state,state);assert.equal(m.speech_act,act);
 assert.deepEqual(decodeStoryMidi(expandChordMidi(compactChordMidi(scored.midi,a.atoms),a.atoms),a.atoms),m);
 assert.match(scored.description,/does not assert recalling it now/);
 cases++;return {meaning:m,midi:scored.midi,plan};
}
for(const state of [0,1,2])for(const [text,scopes,act='assertion'] of [
 ['Nora remembers Mira.',[]],['The program remembered the route.',['time_before_speech']],
 ['I remember you.',[]],['We remember the gate.',[]],
 ['The program does not remember the route.',['negation']],
 ['Nora can remember the route.',['ability']],['Nora cannot remember the route.',['negation','ability']],
 ['Nora might not remember the route.',['modality_possible','negation']],
 ['Nora will remember the route.',['time_after_speech']],
 ['Nora was remembering the route.',['time_before_speech','aspect_ongoing']],
 ['Did the program remember the route?',['time_before_speech'],'question'],
 ['Remember the route.',[],'command'],["Please don't remember the route.",['negation'],'command'],
 ['Nora remembered the route yesterday.',['time_previous_day','time_before_speech']]
])await hear(text,{scopes,state,act});
for(const state of [0,1,2]){
 for(const [prefix,q,negative] of [['Every','all',false],['No','none',false],['Not every','all',true]])
  await hear(prefix+' worker remembers the route.',{state,q,negative});
 for(const meaning of ['necessary','obligated']){
  await hear('Nora must not remember the route.',{state,scopes:['modality_'+meaning,'negation'],answers:{requirement0:meaning}});
  await hear('Nora does not have to remember the route.',{state,scopes:['negation','modality_'+meaning],answers:{requirement0:meaning}});
 }
}
const retained=await hear('The program remembers the route.');
assert.deepEqual(retained.meaning.entities.map(e=>e.identity.phonemes),await Promise.all(['program','route'].map(async label=>(await encodeName(label)).phonemes)));
const recalled=await scoreStory(storyReading('The program remembers the route.',a,{answers:{retrieval0:'retrieval'}}),a);
assert.notEqual(hash(retained.midi),hash(recalled.midi));
assert.notEqual(decodeStoryMidi(recalled.midi,a.atoms).events[0].predicate,'MIN:010');
for(const input of ['Nora remembers Mira.','The program remembers the route.','Remember the route.']){
 const initial=storyReading(input,a);assert.equal(initial.question.key,'retrieval0');
 assert.deepEqual(initial.question.options.map(v=>v.value),['retrieval','retained','other']);
 assert.equal(storyReading(input,a,{answers:{retrieval0:'other'}}),null);
 assert.equal(await scoreSongText(input,a,()=>{throw Error('An unchosen word meaning must not produce a score');}),null);
}
for(const input of ['Nora recalls Mira.','Nora recalled the route.']){
 const initial=storyReading(input,a);assert(!initial.question.options.some(v=>v.value==='retained'));
 assert.equal(storyReading(input,a,{answers:{retrieval0:'retained'}}),null);
}
for(const input of ['Nora remembers to save the file.','Nora remembers that Mira left.','Nora remembers Nora.','The program remembers itself.']){
 assert(!storyReading(input,a,{answers:{retrieval0:'retained'}})?.events,input);
}
const passage=await hear('Nora remembers the route. She remembered it.',{answers:{retrieval1:'retained'}});
assert.deepEqual(passage.meaning.events.map(e=>[e.predicate,e.arguments.map(v=>v.entity),e.scopes]),[
 ['MIN:010',[0,1],[]],['MIN:010',[0,1],['time_before_speech']]]);
const ordered=await hear('Nora remembered the route before Mira arrived.',{scopes:['time_before_speech']});
assert.deepEqual(ordered.meaning.relations,[{kind:'before',events:[0,1]}]);
const conditional=await hear('If Nora remembers the route, Mira will leave.');
assert.deepEqual(conditional.meaning.relations,[{kind:'condition',events:[0,1]}]);
assert.deepEqual(conditional.meaning.events[1].scopes,['time_after_speech']);
const requirement=storyReading('Nora must remember the route.',a);
assert.equal(requirement.question.key,'requirement0');
assert.equal(storyReading('Nora must remember the route.',a,{answers:{requirement0:'obligated'}}).question.key,'retrieval0');
// New combinations chosen after the initial implementation; these are engineering
// probes, not independent linguistic adjudication or a general coverage score.
const fresh=[
 ['The program had to remember the route.',{scopes:['time_before_speech','modality_obligated'],answers:{requirement0:'obligated'}}],
 ['Each worker might remember the route.',{q:'all',scopes:['modality_possible']}],
 ['Nora did not remember the stored file.',{scopes:['time_before_speech','negation']}],
 ['Must we remember you?',{act:'question',scopes:['modality_obligated'],answers:{requirement0:'obligated'}}],
 ['The program remembered the route after Mira arrived.',{scopes:['time_before_speech']}],
 ['Nora remembers Mira and hears the bell.',{}],
 ['Does no program remember the route?',{q:'none',act:'question'}],
 ['Nora must remember the route tomorrow.',{scopes:['modality_necessary','time_next_day'],answers:{requirement0:'necessary',timeScope0:'event'}}]
];
for(const [text,expected] of fresh){
 const {meaning:m}=await hear(text,expected);
 if(text.includes('stored'))assert.deepEqual(m.events[0].arguments[1].properties,['DAT:000']);
 if(text.includes('after'))assert.deepEqual(m.relations,[{kind:'before',events:[1,0]}]);
 if(text.includes('hears'))assert.deepEqual(m.events[1].arguments.map(v=>v.entity),[0,2]);
}
console.log(`PASS ${cases} retained-memory melody/chord pairs (including ${fresh.length} new combinations), scope, references, requirements, conditions and questions; 24 prior recall performances exact; unchosen/unsupported readings remain unscored.`);
