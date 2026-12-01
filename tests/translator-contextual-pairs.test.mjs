import assert from 'node:assert/strict';
import fs from 'node:fs';
import {createHash} from 'node:crypto';
import {storyReading} from '../site/translator/story_readings.mjs';
import {scoreStory,decodeStoryMidi} from '../site/translator/story_music.mjs';
import {scoreSongText} from '../site/translator/song_lines.mjs';
import {compactChordMidi,expandChordMidi} from '../site/translator/compact_chords.mjs';
import {readSongLine} from '../site/translator/song_readback.mjs';
import {decodeStrictMusicMidi} from '../site/translator/strict_music_decoder.mjs';
import {notesFromMidi,midiFromNoteTimeline} from '../site/translator/performance_codec.mjs';
import {grammarMarker} from '../site/translator/scheduler.mjs';
import {informationFrame,informationPassageFrames} from '../site/translator/information_passage_frames.mjs';
import {encodeName} from '../site/translator/names.mjs';
const a=JSON.parse(fs.readFileSync(new URL('../site/translator/data/index.json',import.meta.url)));
const hash=b=>createHash('sha256').update(b).digest('hex');
const legacy=JSON.parse(fs.readFileSync(new URL('./contextual_pair_legacy_2026_12_01.json',import.meta.url)));
assert.equal(legacy.cases.length,75);
const pinnedMarkers=new Set(legacy.frames.map(f=>f.marker));
assert.deepEqual(informationPassageFrames().filter(f=>pinnedMarkers.has(f.marker)),legacy.frames);
assert.deepEqual(informationPassageFrames().filter(f=>f.marker.startsWith('story_contextual_pair_')),['open','close'].map((side,i)=>({marker:'story_contextual_pair_'+side,path:[0,i?23:-23,31,i?23:-23,0]})));
for(const row of legacy.cases){
  const {midi}=await scoreStory(storyReading(row.text,a,{answers:row.answers}),a);
  assert.equal(hash(midi),row.melody_sha256,row.text);
  assert.equal(hash(compactChordMidi(midi,a.atoms)),row.chords_sha256,row.text);
  assert.deepEqual(decodeStoryMidi(midi,a.atoms),row.meaning,row.text);
}
const wait='CMP:e17374fbc08546afa196b2cd',anger='CMP:cb08e472d5553618f3c93a4b';
let pairs=0;
async function hear(text,{state=1,noun='workers',predicate=wait,role='actor',scopes=['time_before_speech'],negative=false,act='assertion',answers={}}={}){
  const plan=storyReading(text+' ['+state+']',a,{answers});assert(plan?.events,text+' '+JSON.stringify(plan));
  const {midi,meaning,description}=await scoreStory(plan,a),heard=decodeStoryMidi(midi,a.atoms);
  assert.deepEqual(heard,meaning);assert.equal(heard.profile,'EZ-STORY-1');
  assert.deepEqual(heard.entities,[{identity:{kind:'contextual_pair',cardinality:'2',restriction:{kind:'phonemic',reference_mode:'nominal_class',phonemes:(await encodeName(noun)).phonemes,instance_code:null}},plural:true,owner:null}]);
  assert.deepEqual(heard.events,[{predicate,arguments:[{role,entity:0,properties:[]}],scopes,quantifier:'all',negated_quantifier:negative}]);
  assert.deepEqual(heard.relations,[]);assert.equal(heard.runtime_state,state);assert.equal(heard.speech_act,act);
  assert(description.includes('particular pair of two distinct members'));assert(!description.includes('[object Object]'));
  const chords=compactChordMidi(midi,a.atoms),expanded=expandChordMidi(chords,a.atoms);
  assert.deepEqual(decodeStoryMidi(expanded,a.atoms),heard);
  assert.deepEqual((await readSongLine(chords,a.atoms,a.compounds,true)).meaning,heard);
  pairs++;return {plan,midi,meaning:heard};
}
for(const state of [0,1,2]){
  for(const [prefix,negative] of [['Both',false],['Both the',false],['Not both',true],['Not both the',true]]){
    for(const [body,noun,predicate,role] of [
      ['workers waited.','workers',wait,'actor'],['robots arrived.','robot','MOV:110','actor'],
      ['gates were closed.','gate','CMP:82a697e83c845e4a7b38b53e','bearer'],
      ['hatches closed.','hatches','CMP:9a954f78879ed70ce262bdc5','bearer'],
      ['records were stored.','record','DAT:000','bearer'],
      ['children were afraid.','child','CMP:c3f2bafbd6b9f7374885936e','experiencer'],
      ['children were angry.','child',anger,'experiencer']
    ])await hear(prefix+' '+body,{state,negative,noun,predicate,role});
  }
  for(const [text,scopes,negative=false,answers={}] of [
    ['Both workers wait.',[]],['Both workers will wait.',['time_after_speech']],
    ['Both workers might not wait.',['modality_possible','negation']],
    ['Both workers cannot wait.',['negation','ability'],false,{quantityScope0:'each'}],
    ['Both workers cannot wait.',['ability'],true,{quantityScope0:'not_all'}],
    ['Both workers did not wait.',['time_before_speech','negation'],false,{quantityScope0:'each'}],
    ['Both workers did not wait.',['time_before_speech'],true,{quantityScope0:'not_all'}],
    ['Both workers must wait.',['modality_obligated'],false,{requirement0:'obligated'}],
    ['Both workers must wait.',['modality_necessary'],false,{requirement0:'necessary'}]
  ])await hear(text,{state,scopes,negative,answers});
  await hear('Did both workers wait?',{state,act:'question'});
  await hear('Were both gates closed?',{state,act:'question',noun:'gate',role:'bearer',predicate:'CMP:82a697e83c845e4a7b38b53e'});
  await hear('Are both children angry?',{state,act:'question',noun:'child',role:'experiencer',predicate:anger,scopes:[]});
  await hear('Both children must not be angry.',{state,noun:'child',role:'experiencer',predicate:anger,scopes:['modality_obligated','negation'],answers:{requirement0:'obligated'}});
}
const forward=await hear('Both workers waited.');
const withArticle=await hear('Both the workers waited.');assert.equal(hash(forward.midi),hash(withArticle.midi));
const negative=await hear('Not both workers waited.',{negative:true});
const eachNegative=await hear('Both workers did not wait.',{scopes:['time_before_speech','negation'],answers:{quantityScope0:'each'}});
assert.equal(storyReading('Both workers did not wait.',a).question.key,'quantityScope0');
assert(storyReading('Both workers did not wait.',a,{answers:{quantityScope0:'other'}}).unsupported);
assert.equal(await scoreSongText('Both workers did not wait.',a,()=>{throw Error('Unchosen negative must not score');}),null);
const exact=await scoreStory(storyReading('Exactly two workers waited.',a),a);
const every=await scoreStory(storyReading('Every worker waited.',a),a);
assert.equal(new Set([forward,negative,eachNegative,exact,every].map(r=>hash(r.midi))).size,5);
assert.deepEqual(exact.meaning.events[0].quantifier,{kind:'exact',value:'2'});
assert.equal(every.meaning.entities[0].identity.kind,'phonemic');
// Independent finite models: the contextual pair is not the complete class,
// and it must remain a pair before positive/negative predication is evaluated.
function pairTruth(meaning,members,context){
  if(context.length!==2||new Set(context).size!==2)return null;
  const selected=context.map(id=>members.find(m=>m.id===id));
  if(selected.some(m=>!m||!m.worker))return null;
  const e=meaning.events[0],values=selected.map(m=>e.scopes.includes('negation')?!m.waited:m.waited);
  const all=values.every(Boolean);return e.negated_quantifier?!all:all;
}
const workers=[{id:'a',worker:true,waited:true},{id:'b',worker:true,waited:false},{id:'c',worker:true,waited:true}];
assert.equal(pairTruth(forward.meaning,workers,['a','b']),false);
assert.equal(workers.filter(m=>m.waited).length===2,true);
assert.equal(pairTruth(forward.meaning,workers,['a','c']),true);
assert.equal(workers.every(m=>m.waited),false);
const allWaited=workers.map(m=>({...m,waited:true}));
assert.equal(pairTruth(forward.meaning,allWaited,['a','b']),true);
assert.equal(allWaited.filter(m=>m.waited).length===2,false);
for(const context of [[],['a'],['a','a'],['a','b','c'],['a','missing']])
  for(const meaning of [forward.meaning,negative.meaning,eachNegative.meaning])assert.equal(pairTruth(meaning,workers,context),null);
for(const [values,expected] of [[[false,false],[false,true,true]],[[true,false],[false,true,false]],[[true,true],[true,false,false]]]){
  const model=values.map((waited,i)=>({id:String(i),worker:true,waited}));
  assert.deepEqual([forward,negative,eachNegative].map(r=>pairTruth(r.meaning,model,['0','1'])),expected);
}
for(const text of [
  'Both worker waited.','Both tired workers waited.','Both glimmerwise workers waited.',
  'Both workers saved the file.','Both children angered Nora.','Both workers kept the hatch closed.',
  'Both workers waited and Nora arrived.','Both workers waited. They arrived.',
  'Both workers waited yesterday.','Both workers glimmered.','Both of the workers waited.',
  'Both my workers waited.','Both of us waited.'
]){
  assert(!storyReading(text,a)?.events,text);
  assert.equal(await scoreSongText(text,a,()=>{throw Error('Unsupported pair must not score');}),null,text);
}
for(const text of ['Both workers waited.','Both workers might wait.'])
  assert(storyReading(text,a,{preferences:[{forms:['wait'],root:'MIN:111'}]})?.unsupported,text);
for(const change of [
  p=>p.entities[0].contextualPair='two',p=>p.entities[0].domain='people',
  p=>p.entities[0].plural=false,p=>p.entities[0].referenceKind='definite_nominal',
  p=>p.events[0].quantifier='none',p=>p.events[0].quantifier=null,
  p=>p.events[0].arguments[0].entity=1,p=>p.act='command'
]){const plan=structuredClone(forward.plan);change(plan);await assert.rejects(()=>scoreStory(plan,a),/Invalid contextual-pair/);}
// Change the actual performed frames, require valid low-level music, and then
// reject an invalid semantic domain, quantifier or role binding.
const options={allowDraftInformationPassage:true,allowDraftQuantified:true};
const observed=decodeStrictMusicMidi(forward.midi,a.atoms,options),timeline=notesFromMidi(forward.midi);
function replaceMarkers(replacements){
  let notes=timeline.notes.map(n=>({...n}));
  for(const [old,name]of replacements){
    const token=observed.tokens.find(t=>t.marker===old);assert(token);
    const event=name.startsWith('story_')?informationFrame(name,60):grammarMarker({performance:{anchor_midi:60}},'mutation',name);
    let count=0;notes=notes.map(n=>n.start_tick>=token.start_tick&&n.end_tick<=token.end_tick?{...n,midi:event.address_absolute_midi[count++]}:n);
    assert.equal(count,event.address_absolute_midi.length);
  }
  const bytes=midiFromNoteTimeline(notes,timeline.division,timeline.tempos[0].value);
  decodeStrictMusicMidi(bytes,a.atoms,options);return bytes;
}
for(const changes of [
  [['quantifier_all_open','quantifier_none_open'],['quantifier_all_close','quantifier_none_close']],
  [['story_contextual_pair_open','story_contextual_set_open'],['story_contextual_pair_close','story_contextual_set_close']],
  [['story_contextual_pair_open','story_people_set_open'],['story_contextual_pair_close','story_people_set_close']],
  [['role_actor_open','role_bearer_open'],['role_actor_close','role_bearer_close']]
])assert.throws(()=>decodeStoryMidi(replaceMarkers(changes),a.atoms),/Invalid|Unsupported|malformed/);
console.log(`PASS ${pairs} contextual-pair melody/chord pairs; 75 frozen earlier performances and 46 frames preserved; domain/count/all contrasts, presupposition and negative scope, runtime 0/1/2; four malformed performed bindings rejected.`);
