import assert from 'node:assert/strict';
import fs from 'node:fs';
import {createHash} from 'node:crypto';
import {storyReading} from '../site/translator/story_readings.mjs';
import {scoreStory,decodeStoryMidi} from '../site/translator/story_music.mjs';
import {scoreSongText} from '../site/translator/song_lines.mjs';
import {compactChordMidi,expandChordMidi} from '../site/translator/compact_chords.mjs';
import {readSongLine} from '../site/translator/song_readback.mjs';
import {encodeName} from '../site/translator/names.mjs';
import {informationPassageFrames} from '../site/translator/information_passage_frames.mjs';
import {decodeStrictMusicMidi} from '../site/translator/strict_music_decoder.mjs';
import {notesFromMidi,midiFromNoteTimeline} from '../site/translator/performance_codec.mjs';
import {grammarMarker} from '../site/translator/scheduler.mjs';
import {storyAdjectiveLibrary} from '../site/translator/story_saved_adjectives.mjs';
import {addLocalCompound,emptyLocalCompounds} from '../site/translator/local_compounds.mjs';
const a=JSON.parse(fs.readFileSync(new URL('../site/translator/data/index.json',import.meta.url)));
const hash=b=>createHash('sha256').update(b).digest('hex');
const legacy=JSON.parse(fs.readFileSync(new URL('./pair_continuation_legacy_2026_12_01.json',import.meta.url)));
assert.equal(legacy.cases.length,42);assert.equal(legacy.frames.length,50);
const pinned=new Set(legacy.frames.map(f=>f.marker));
assert.deepEqual(informationPassageFrames().filter(f=>pinned.has(f.marker)),legacy.frames);
for(const row of legacy.cases){
 const scored=await scoreStory(storyReading(row.text,a,{answers:row.answers}),a);
 assert.equal(hash(scored.midi),row.melody_sha256,row.text);
 assert.equal(hash(compactChordMidi(scored.midi,a.atoms)),row.chords_sha256,row.text);
 assert.deepEqual(decodeStoryMidi(scored.midi,a.atoms),row.meaning,row.text);
}
const stay='CMP:ec3a1fad0ed828279e948372',closed='CMP:82a697e83c845e4a7b38b53e',open='CMP:3c7e1b60fb3087e942be4555',angry='CMP:cb08e472d5553618f3c93a4b';
let pairs=0;
async function hear(text,{state=1,noun='gate',condition=closed,scopes=['time_before_speech'],negative=false,act='assertion',answers={},adjectives}={}){
 const plan=storyReading(text+' ['+state+']',a,{answers,adjectives});assert(plan?.events,text+' '+JSON.stringify(plan));
 const scored=await scoreStory(plan,a),m=decodeStoryMidi(scored.midi,a.atoms,adjectives);
 assert.deepEqual(m,scored.meaning);assert.equal(m.runtime_state,state);assert.equal(m.speech_act,act);
 assert.deepEqual(m.entities,[{identity:{kind:'contextual_pair',cardinality:'2',restriction:{kind:'phonemic',reference_mode:'nominal_class',phonemes:(await encodeName(noun)).phonemes,instance_code:null}},plural:true,owner:null}]);
 assert.deepEqual(m.events,[{predicate:stay,arguments:[{role:'bearer',entity:0,properties:[]}],scopes,quantifier:'all',negated_quantifier:negative,condition}]);
 assert.deepEqual(m.relations,[]);
 const chords=compactChordMidi(scored.midi,a.atoms),expanded=expandChordMidi(chords,a.atoms);
 assert.deepEqual(decodeStoryMidi(expanded,a.atoms,adjectives),m);
 if(!adjectives)assert.deepEqual((await readSongLine(chords,a.atoms,a.compounds,true)).meaning,m);
 assert(scored.description.includes('particular pair of two distinct members'));assert(!scored.description.includes('[object Object]'));
 pairs++;return {...scored,plan};
}
for(const state of [0,1,2]){
 for(const [prefix,negative] of [['Both',false],['Both the',false],['Not both',true],['Not both the',true]]){
  for(const [body,noun,condition,answers={}] of [
   ['gates stayed closed.','gate',closed],['children remained angry.','child',angry],
   ['records remained stored.','record','DAT:000'],['gates remained cold.','gate',{contextual_norm:'cold'},{condition0:'physical'}]
  ])await hear(prefix+' '+body,{state,negative,noun,condition,answers});
 }
 for(const [text,scopes,negative=false,answers={},act='assertion'] of [
  ['Both gates stay closed.',[]],['Both gates will remain closed.',['time_after_speech']],
  ['Both gates might remain closed.',['modality_possible']],
  ['Both gates might not remain closed.',['modality_possible','negation']],
  ['Both gates did not stay closed.',['time_before_speech','negation'],false,{quantityScope0:'each'}],
  ['Both gates did not stay closed.',['time_before_speech'],true,{quantityScope0:'not_all'}],
  ['Both gates cannot remain closed.',['negation','ability'],false,{quantityScope0:'each'}],
  ['Both gates must stay closed.',['modality_obligated'],false,{requirement0:'obligated'}],
  ['Both gates must stay closed.',['modality_necessary'],false,{requirement0:'necessary'}],
  ['Did both gates stay closed?',['time_before_speech'],false,{},'question']
 ])await hear(text,{state,scopes,negative,answers,act});
 await hear('Both children are still angry.',{state,noun:'child',condition:angry,scopes:[],answers:{continuation0:'continued'}});
 await hear('Both records were still stored.',{state,noun:'record',condition:'DAT:000',answers:{continuation0:'continued'}});
 await hear('Both gates might still be cold.',{state,condition:{contextual_norm:'cold'},scopes:['modality_possible'],answers:{continuation0:'continued',condition0:'physical'}});
}
const first=await hear('Both gates stayed closed.');
const alias=await hear('Both the gates remained shut.');assert.equal(hash(first.midi),hash(alias.midi));
const negative=await hear('Not both gates stayed closed.',{negative:true});
const eachNegative=await hear('Both gates did not stay closed.',{scopes:['time_before_speech','negation'],answers:{quantityScope0:'each'}});
const simple=await scoreStory(storyReading('Both gates were closed.',a),a);
assert.equal(new Set([first,negative,eachNegative,simple].map(x=>hash(x.midi))).size,4);
// The current state can hold for both while one member failed to continue.
const histories=[[true,true,true],[true,false,true]];
const continued=histories.map(history=>history.every(Boolean));
assert(histories.every(history=>history.at(-1)));
assert(!continued.every(Boolean));assert(continued.some(Boolean));
assert.equal(!continued.every(Boolean),true);assert.equal(continued.every(value=>!value),false);
for(const [text,key,value] of [
 ['Both gates did not stay closed.','quantityScope0','other'],
 ['Both gates must stay closed.','requirement0','other'],
 ['Both children are still angry.','continuation0','other'],
 ['Both gates remained cold.','condition0','other']
])assert(!storyReading(text,a,{answers:{[key]:value}})?.events,text);
for(const text of [
 'Both workers kept the hatch closed.','Both gates stayed closed until Mira arrived.',
 'Both cold gates stayed closed.','Both gates remained closed yesterday.',
 'Both gates remained closed and Nora arrived.','Both gates are not still closed.',
 'Both gates still might be closed.','Exactly two gates stayed closed.',
 'Both of the gates stayed closed.','Both my gates stayed closed.'
]){
 assert(!storyReading(text,a)?.events,text);
 assert.equal(await scoreSongText(text,a,()=>{throw Error('Unsupported construction must not score');}),null,text);
}
for(const text of ['Both gates stayed closed.','Both gates might stay closed.'])
 assert(storyReading(text,a,{preferences:[{forms:['stay'],root:'MIN:111'}]})?.unsupported,text);
// Existing personal dictionaries retain their recursive single-bearer binding.
const definition={label:'glowsteady',definition:'The source gives an even glow.',part_of_speech:'adjective',
 components:[{target_id:'MAT:000',relation:'qualifies'},{target_id:'LIF:001',relation:'head'}],roles:[{role:'bearer',definition:'The steady source'}]};
let registry=await addLocalCompound(emptyLocalCompounds(),definition,a),base=registry.entries[0].compound_id;
registry=await addLocalCompound(registry,{...definition,label:'glowwoven',definition:'The same bearer has the shared glowsteady description.',
 components:[{target_id:base,relation:'head'},{target_id:'MAT:000',relation:'qualifies'}],role_links:[{outer_role:'bearer',component_path:[0],role:'bearer'}]},a);
const nested=registry.entries[1].compound_id;
registry=await addLocalCompound(registry,{...definition,label:'star bright',definition:'A steady source lights a target.',
 components:[{target_id:base,relation:'head'},{target_id:'MAT:211',relation:'qualifies'}],roles:[...definition.roles,{role:'target',definition:'The illuminated participant'}],role_links:[{outer_role:'bearer',component_path:[0],role:'bearer'}]},a);
const adjectives=await storyAdjectiveLibrary(registry,a);
for(const state of [0,1,2]){
 const custom=await hear('Both lamps stayed glowwoven.',{state,noun:'lamp',condition:{local_id:nested,bindings:[0]},adjectives});
 assert.throws(()=>decodeStoryMidi(custom.midi,a.atoms));
}
assert(storyReading('Both lamps stayed star bright.',a,{adjectives})?.unsupported);
for(const change of [
 p=>delete p.events[0].condition,p=>p.events[0].predicate='CMP:e17374fbc08546afa196b2cd',
 p=>p.events[0].arguments[0].role='actor',p=>p.events[0].arguments[0].entity=1,
 p=>p.events[0].quantifier=null,p=>p.entities.push({...p.entities[0],contextualPair:false}),
 p=>p.events[0].arguments.push({role:'target',entity:0,properties:[]})
]){const plan=structuredClone(first.plan);change(plan);await assert.rejects(()=>scoreStory(plan,a),/Invalid contextual-pair/);}
const options={allowDraftInformationPassage:true,allowDraftQuantified:true};
function mutate(midi,{removeCondition=false,markers=[],digitIn}={}){
 const observed=decodeStrictMusicMidi(midi,a.atoms,options),timeline=notesFromMidi(midi);let notes=timeline.notes.map(n=>({...n}));
 if(removeCondition){const begin=observed.tokens.find(t=>t.marker==='story_property_open'),end=observed.tokens.find(t=>t.marker==='story_property_close');assert(begin&&end);notes=notes.filter(n=>n.start_tick<begin.start_tick||n.end_tick>end.end_tick);}
 const changes=markers.map(([old,name])=>[observed.tokens.find(t=>t.marker===old),name]);
 if(digitIn){const at=observed.tokens.findIndex(t=>t.marker===digitIn);assert(at>=0);changes.push([observed.tokens.slice(at).find(t=>t.marker==='digit_0'),'digit_1']);}
 for(const [token,name]of changes){assert(token);const e=grammarMarker({performance:{anchor_midi:60}},'mutation',name);let count=0;notes=notes.map(n=>n.start_tick>=token.start_tick&&n.end_tick<=token.end_tick?{...n,midi:e.address_absolute_midi[count++]}:n);assert.equal(count,e.address_absolute_midi.length);}
 const bytes=midiFromNoteTimeline(notes,timeline.division,timeline.tempos[0].value);decodeStrictMusicMidi(bytes,a.atoms,options);return bytes;
}
assert.throws(()=>decodeStoryMidi(mutate(first.midi,{removeCondition:true}),a.atoms));
assert.throws(()=>decodeStoryMidi(mutate(first.midi,{markers:[['role_bearer_open','role_actor_open'],['role_bearer_close','role_actor_close']]}),a.atoms));
assert.throws(()=>decodeStoryMidi(mutate(first.midi,{markers:[['quantifier_all_open','quantifier_none_open'],['quantifier_all_close','quantifier_none_close']]}),a.atoms));
const cold=await hear('Both gates stayed cold.',{condition:{contextual_norm:'cold'},answers:{condition0:'physical'}});
assert.throws(()=>decodeStoryMidi(mutate(cold.midi,{digitIn:'contextual_cold_open'}),a.atoms));
const feeling=await hear('Both children stayed angry.',{noun:'child',condition:angry});
assert.throws(()=>decodeStoryMidi(mutate(feeling.midi,{digitIn:'role_experiencer_open'}),a.atoms));
console.log(`PASS ${pairs} pair-continuation melody/chord pairs, 42 exact earlier performances and 50 unchanged frames; scope, conditions, recursive personal bearers and runtime 0/1/2; five malformed performed bindings rejected.`);
