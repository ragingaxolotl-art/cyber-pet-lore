import assert from 'node:assert/strict';
import fs from 'node:fs';
import {createHash} from 'node:crypto';
import {storyReading} from '../site/translator/story_readings.mjs';
import {scoreStory,decodeStoryMidi} from '../site/translator/story_music.mjs';
import {scoreSongText} from '../site/translator/song_lines.mjs';
import {readSongLine} from '../site/translator/song_readback.mjs';
import {decodeFeltConditionMidi} from '../site/translator/felt_decoder.mjs';
import {decodeStrictMusicMidi} from '../site/translator/strict_music_decoder.mjs';
import {compactChordMidi,expandChordMidi} from '../site/translator/compact_chords.mjs';
import {notesFromMidi,midiFromNoteTimeline} from '../site/translator/performance_codec.mjs';
const a=JSON.parse(fs.readFileSync(new URL('../site/translator/data/index.json',import.meta.url)));
const hash=b=>createHash('sha256').update(b).digest('hex');
const roots={happy:'CMP:c58b38d03fab27880ac3e1f0',sad:'CMP:d54499d2989fa97349e8e23d',hungry:'CMP:748be1f0ce7ceb2963716292',thirsty:'CMP:60cd46250d183e3105b7250a',tired:'CMP:3c13b9c619d95f1c40ea5da5'};
const load=id=>a.compound_plans[id]?.required_roles.length?{authority:a}:
 JSON.parse(fs.readFileSync(new URL('../site/translator/'+a.resolution_files[id],import.meta.url))).variants['assertion:1'];
const legacy=JSON.parse(fs.readFileSync(new URL('./required_feelings_legacy_2026_11_30.json',import.meta.url)));
for(const row of legacy.cases){
 const result=await scoreSongText(row.text,a,load);assert(result,row.text);
 assert.equal(hash(result.midi),row.melody_sha256,row.text);
 assert.equal(hash(compactChordMidi(result.midi,a.atoms)),row.chords_sha256,row.text);
 assert.deepEqual(decodeFeltConditionMidi(result.midi,a.atoms),row.meaning,row.text);
}
assert.equal(legacy.cases.length,60);
const attributes=JSON.parse(fs.readFileSync(new URL('./required_feelings_property_legacy_2026_12_01.json',import.meta.url)));
for(const row of attributes.cases){
 const {midi}=await scoreStory(storyReading(row.text,a),a);
 assert.equal(hash(midi),row.melody_sha256,row.text);
 assert.equal(hash(compactChordMidi(midi,a.atoms)),row.chords_sha256,row.text);
 assert.deepEqual(decodeStoryMidi(midi,a.atoms),row.meaning,row.text);
}
assert.equal(attributes.cases.length,30);
let pairs=0;
async function hear(text,{word='happy',state=1,scopes=['modality_obligated'],answers={requirement0:'obligated'},act='assertion',q=null,negative=false,properties=[]}={}){
 const input=text+' ['+state+']',plan=storyReading(input,a,{answers});
 assert(plan?.events,input+' '+JSON.stringify(plan));
 const {midi}=await scoreStory(plan,a),m=decodeStoryMidi(midi,a.atoms),e=m.events[0];
 assert.equal(e.predicate,roots[word],input);assert.deepEqual(e.scopes,scopes,input);
 assert.deepEqual(e.arguments,[{role:'experiencer',entity:0,properties}],input);
 assert.equal(e.quantifier,q);assert.equal(e.negated_quantifier,negative);
 assert.equal(m.runtime_state,state);assert.equal(m.speech_act,act);
 const chords=compactChordMidi(midi,a.atoms),expanded=expandChordMidi(chords,a.atoms);
 assert.deepEqual(decodeStoryMidi(expanded,a.atoms),m,input);
 const notes=bytes=>notesFromMidi(bytes).notes.map(n=>[n.midi,n.start_tick,n.end_tick]);
 assert.deepEqual(notes(expanded),notes(midi),input);
 assert.deepEqual((await readSongLine(chords,a.atoms,a.compounds,true)).meaning,m,input);
 pairs++;return {meaning:m,midi,plan};
}
// Expectations describe scope independently of the parser. Every existing
// adjective must work with all three runtime endings and both requirement senses.
for(const word of Object.keys(roots))for(const state of [0,1,2]){
 await hear(`Nora needs to be ${word}.`,{word,state,scopes:['modality_necessary'],answers:{}});
 for(const mode of ['necessary','obligated'])for(const [text,scopes] of [
  [`Nora must be ${word}.`,['modality_'+mode]],
  [`Nora must not be ${word}.`,['modality_'+mode,'negation']],
  [`Nora does not have to be ${word}.`,['negation','modality_'+mode]]
 ])await hear(text,{word,state,scopes,answers:{requirement0:mode}});
}
const forms=[
 ['The child has to be happy.',[]],['We have to be happy.',[]],
 ["Nora mustn't be happy.",['inside']],['Nora has to not be happy.',['inside']],
 ["Nora doesn't have to be happy.",['negation']],
 ['Nora had to be happy.',['time_before_speech']],
 ['Nora did not have to be happy.',['time_before_speech','negation']],
 ['Nora will have to be happy.',['time_after_speech']],
 ['Nora will not have to be happy.',['time_after_speech','negation']],
 ['Nora might have to be happy.',['modality_possible']],
 ['Nora might not have to be happy.',['modality_possible','negation']],
 ['Must Nora be happy?',[],'question'],
 ['Does the child have to be happy?',[],'question'],
 ['Did Nora not have to be happy?',['time_before_speech','negation'],'question']
];
for(const state of [0,1,2])for(const mode of ['necessary','obligated'])for(const [text,outer,act='assertion'] of forms){
 const scopes=[...outer.filter(s=>s!=='inside'),'modality_'+mode,...(outer.includes('inside')?['negation']:[])];
 assert.equal(storyReading(text,a).question.key,'requirement0',text);
 await hear(text,{state,scopes,act,answers:{requirement0:mode}});
}
for(const state of [0,1,2]){
 for(const [prefix,q,negative] of [['Every','all',false],['No','none',false],['Not every','all',true]]){
  const {meaning:m}=await hear(prefix+' child must be hungry.',{word:'hungry',state,q,negative});
  assert.equal(m.entities[0].identity.reference_mode,'nominal_class');assert(m.entities[0].plural);
 }
 await hear('Every child does not have to be tired.',{word:'tired',state,q:'all',scopes:['negation','modality_obligated'],answers:{requirement0:'obligated',quantityScope0:'each'}});
 await hear('Every child does not have to be tired.',{word:'tired',state,q:'all',negative:true,answers:{requirement0:'obligated',quantityScope0:'not_all'}});
 for(const scope of ['event','claim'])await hear('Nora must be happy tomorrow.',{state,scopes:scope==='event'?['modality_obligated','time_next_day']:['time_next_day','modality_obligated'],answers:{requirement0:'obligated',timeScope0:scope}});
}
const deictic=await hear('Must we be thirsty?',{word:'thirsty',act:'question'});
assert.deepEqual(deictic.meaning.entities[0].identity,{kind:'deictic',role:'speaker_group'});assert(deictic.meaning.entities[0].plural);
const paragraph=await hear('Nora must be happy. They do not have to be sad.',{answers:{requirement0:'obligated',requirement1:'necessary'}});
assert.equal(paragraph.meaning.events[1].predicate,roots.sad);
assert.deepEqual(paragraph.meaning.events[1].arguments,[{role:'experiencer',entity:0,properties:[]}]);
assert.deepEqual(paragraph.meaning.events[1].scopes,['negation','modality_necessary']);
await hear('The tired child must be happy.',{properties:[roots.tired]});
const notSad=await hear('Nora must not be sad.',{word:'sad',scopes:['modality_obligated','negation']});
const happy=await hear('Nora must be happy.');assert.notEqual(hash(notSad.midi),hash(happy.midi));
// Negating the requirement differs from requiring the negated state.
const optional=await hear('Nora does not have to be sad.',{word:'sad',scopes:['negation','modality_obligated']});
const evaluate=(scopes,worlds,world)=>!scopes.length?world:scopes[0]==='negation'?!evaluate(scopes.slice(1),worlds,world):
 scopes[0]==='modality_obligated'?worlds.every(w=>evaluate(scopes.slice(1),worlds,w)):(()=>{throw Error('Unexpected scope');})();
assert.deepEqual([notSad,optional].map(r=>evaluate(r.meaning.events[0].scopes,[true,false],true)),[false,true]);
for(const text of ['Nora must be happy.','Nora has to be hungry.']){
 assert.equal(storyReading(text,a).question.key,'requirement0');
 assert.equal(await scoreSongText(text,a,load),null,text);
 assert(storyReading(text,a,{answers:{requirement0:'other'}}).unsupported);
}
for(const text of [
 'Nora have to be happy.','We has to be sad.','Nora must is happy.',
 'Nora must be very happy.','Nora must be happy about the result.',
 'Nora must be glimmerwise.','Nora must feel happy.','Nora must be feeling sad.',
 'Nora must have been happy.','Nora should be happy.',
 'Nora must be happy and Mira must be sad.','If Mira waits, Nora must be happy.',
 'Nora might have to be happy tomorrow.','Every child must be hungry tomorrow.'
]){
 assert(!storyReading(text,a,{answers:{requirement0:'obligated',requirement1:'obligated',timeScope0:'event'}})?.events,text);
 assert.equal(await scoreSongText(text,a,load),null,text);
}
// Mutate the performed notes, not source IR. Both participant numbers are valid,
// but the compound's nested experiencer must agree with its outer sentence role.
const binding=await hear('Nora must be happy. Mira must be sad.',{answers:{requirement0:'obligated',requirement1:'obligated'}});
const observed=decodeStrictMusicMidi(binding.midi,a.atoms,{allowDraftInformationPassage:true});
const digits=observed.tokens.filter(t=>/^digit_[01]$/.test(t.marker||''));
assert.deepEqual(digits.map(t=>t.marker),['digit_0','digit_0','digit_1','digit_1']);
const timeline=notesFromMidi(binding.midi),within=(n,t)=>n.start_tick>=t.start_tick&&n.end_tick<=t.end_tick;
function substitute(target,source){
 const pitches=timeline.notes.filter(n=>within(n,source)).map(n=>n.midi);let i=0;
 const notes=timeline.notes.map(n=>within(n,target)?{...n,midi:pitches[i++]}:n);assert.equal(i,pitches.length);
 return midiFromNoteTimeline(notes,timeline.division,timeline.tempos[0].value);
}
for(const target of [digits[0],digits[1]]){
 const corrupted=substitute(target,digits[2]);
 decodeStrictMusicMidi(corrupted,a.atoms,{allowDraftInformationPassage:true});
 assert.throws(()=>decodeStoryMidi(corrupted,a.atoms),/Invalid|Unsupported|malformed/);
}
console.log(`PASS ${pairs} required-feeling melody/chord pairs; duty/necessity, negation, time, quantifiers, neutral references and runtime 0/1/2; 60 standalone and 30 attributed legacy performances exact; mismatched performed bindings rejected.`);
