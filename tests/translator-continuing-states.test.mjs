import assert from 'node:assert/strict';
import fs from 'node:fs';
import {createHash} from 'node:crypto';
import {storyReading} from '../site/translator/story_readings.mjs';
import {scoreStory,decodeStoryMidi} from '../site/translator/story_music.mjs';
import {scoreSongText} from '../site/translator/song_lines.mjs';
import {compactChordMidi,expandChordMidi} from '../site/translator/compact_chords.mjs';
import {readSongLine} from '../site/translator/song_readback.mjs';
const a=JSON.parse(fs.readFileSync(new URL('../site/translator/data/index.json',import.meta.url)));
const hash=b=>createHash('sha256').update(b).digest('hex');
const legacy=JSON.parse(fs.readFileSync(new URL('./continuing_states_legacy_2026_12_01.json',import.meta.url)));
for(const row of legacy.cases){
 const {midi}=await scoreStory(storyReading(row.text,a,{answers:row.answers}),a);
 assert.equal(hash(midi),row.melody_sha256,row.text);
 assert.equal(hash(compactChordMidi(midi,a.atoms)),row.chords_sha256,row.text);
 assert.deepEqual(decodeStoryMidi(midi,a.atoms),row.meaning,row.text);
}
assert.equal(legacy.cases.length,48);
const happy='CMP:c58b38d03fab27880ac3e1f0',tired='CMP:3c13b9c619d95f1c40ea5da5',open='CMP:3c7e1b60fb3087e942be4555';
let pairs=0;
async function hear(text,{condition=happy,state=1,scopes=[],answers={},act='assertion',q=null,negative=false,properties=[]}={}){
 const plan=storyReading(text+' ['+state+']',a,{answers:{continuation0:'continued',...answers}});
 assert(plan?.events,text+' '+JSON.stringify(plan));
 const {midi}=await scoreStory(plan,a),m=decodeStoryMidi(midi,a.atoms),e=m.events[0];
 assert.equal(e.predicate,'CMP:ec3a1fad0ed828279e948372');
 assert.deepEqual(e.condition,condition);assert.deepEqual(e.scopes,scopes,text);
 assert.deepEqual(e.arguments,[{role:'bearer',entity:0,properties}]);
 assert.equal(e.quantifier,q);assert.equal(e.negated_quantifier,negative);
 assert.equal(m.runtime_state,state);assert.equal(m.speech_act,act);
 const chords=compactChordMidi(midi,a.atoms);
 assert.deepEqual(decodeStoryMidi(expandChordMidi(chords,a.atoms),a.atoms),m);
 assert.deepEqual((await readSongLine(chords,a.atoms,a.compounds,true)).meaning,m);
 pairs++;return {meaning:m,midi,plan};
}
const forms=[
 ['Nora is still happy.',[]],['I am still happy.',[]],['We are still happy.',[]],
 ['Nora was still happy.',['time_before_speech']],['We were still happy.',['time_before_speech']],
 ['Nora will still be happy.',['time_after_speech']],
 ['Nora can still be happy.',['ability']],['Nora might still be happy.',['modality_possible']],
 ['Nora needs to still be happy.',['modality_necessary']],
 ['Is Nora still happy?',[],'question'],['Was Nora still happy?',['time_before_speech'],'question'],
 ['Might Nora still be happy?',['modality_possible'],'question'],
 ['Nora was still happy yesterday.',['time_previous_day','time_before_speech']]
];
for(const state of [0,1,2]){
 for(const [text,scopes,act='assertion'] of forms)await hear(text,{state,scopes,act});
 for(const mode of ['necessary','obligated'])await hear('Nora must still be happy.',{state,scopes:['modality_'+mode],answers:{requirement0:mode}});
 for(const word of ['hot','cold','heavy','light','bright','dim','rough','smooth','wide','narrow'])
  await hear(`The box is still ${word}.`,{state,condition:{contextual_norm:word},answers:{condition0:'physical'}});
 for(const [text,condition] of [
  ['The gate is still open.',open],['The hatch is still closed.','CMP:82a697e83c845e4a7b38b53e'],
  ['The record is still stored.','DAT:000'],['The box is still full.','CMP:d03beca450a29869aa6fd980'],
  ['Nora is still sad.','CMP:d54499d2989fa97349e8e23d'],
  ['Nora is still hungry.','CMP:748be1f0ce7ceb2963716292'],
  ['Nora is still thirsty.','CMP:60cd46250d183e3105b7250a'],['Nora is still tired.',tired]
 ])await hear(text,{condition,state});
 for(const [prefix,q,negative] of [['Every','all',false],['No','none',false],['Not every','all',true]]){
  const {meaning:m}=await hear(prefix+' worker is still tired.',{condition:tired,state,q,negative});
  assert.equal(m.entities[0].identity.reference_mode,'nominal_class');assert(m.entities[0].plural);
 }
 for(const kind of ['event','claim'])await hear('Nora might still be happy tomorrow.',{state,scopes:kind==='event'?['modality_possible','time_next_day']:['time_next_day','modality_possible'],answers:{timeScope0:kind}});
}
const subject=await hear('The tired child is still happy.',{properties:[tired]});assert.equal(subject.meaning.entities[0].identity.reference_mode,'definite_nominal');
const reference=await hear('Nora is still happy. They are still tired.',{answers:{continuation1:'continued'}});
assert.equal(reference.meaning.events[1].condition,tired);assert.equal(reference.meaning.events[1].arguments[0].entity,0);
const earlier=await hear('Nora was still happy before Mira arrived.',{scopes:['time_before_speech']});
assert.deepEqual(earlier.meaning.relations,[{kind:'before',events:[0,1]}]);
const conditional=await hear('If Nora is still happy, Mira will leave.');
assert.deepEqual(conditional.meaning.relations,[{kind:'condition',events:[0,1]}]);
assert.deepEqual(conditional.meaning.events[1].scopes,['time_after_speech']);
// New wording must reuse the actual existing continuation music, including the
// continuing condition, rather than scoring only the adjective at an instant.
for(const [text,old,scopes] of [
 ['Nora is still happy.','Nora stays happy.',[]],
 ['Nora was still happy.','Nora stayed happy.',['time_before_speech']],
 ['Nora might still be happy.','Nora might stay happy.',['modality_possible']]
]){
 const {midi}=await hear(text,{scopes});const baseline=await scoreStory(storyReading(old,a),a);
 assert.equal(hash(midi),hash(baseline.midi),text);
}
for(const text of ['Nora is still happy.','The record is still stored.']){
 assert.equal(storyReading(text,a).question.key,'continuation0');
 assert(storyReading(text,a,{answers:{continuation0:'other'}}).unsupported);
 assert.equal(await scoreSongText(text,a,()=>{throw Error('An unchosen interpretation must not score');}),null);
}
for(const text of [
 'Nora is still not happy.','Nora is not still happy.','Nora still might be happy.',
 'Nora is still very happy.','Nora is still glimmerwise.','Nora is still running.',
 'Nora is still happy about the result.','Nora is still happy for an hour.',
 'Nora were still happy.','We is still happy.','Nora are still happy.',
 'Nora must still be happy and Mira waits.'
]){
 assert(!storyReading(text,a,{answers:{continuation0:'continued',requirement0:'obligated'}})?.events,text);
 assert.equal(await scoreSongText(text,a,()=>{throw Error('Unsupported continuation must not score');}),null,text);
}
console.log(`PASS ${pairs} continuing-state melody/chord pairs; scope, state, property binding, quantifiers, time, neutral references and explicit sense; 48 legacy performances exact; unsupported negation/continuing-modality readings remain unscored.`);
