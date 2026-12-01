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
import {informationFrame} from '../site/translator/information_passage_frames.mjs';
import {quantifiedMusicEvent} from '../site/translator/quantified_music.mjs';
import {evaluateQuantifiedPredication} from '../site/translator/quantified_predication.mjs';
import {validStoryCardinality} from '../site/translator/story_cardinality.mjs';
const a=JSON.parse(fs.readFileSync(new URL('../site/translator/data/index.json',import.meta.url))),hash=b=>createHash('sha256').update(b).digest('hex');
const legacy=JSON.parse(fs.readFileSync(new URL('./counted_story_legacy_2026_12_01.json',import.meta.url)));
for(const row of legacy.cases){
 const {midi}=await scoreStory(storyReading(row.text,a,{answers:row.answers}),a);
 assert.equal(hash(midi),row.melody_sha256,row.text);assert.equal(hash(compactChordMidi(midi,a.atoms)),row.chords_sha256,row.text);
 assert.deepEqual(decodeStoryMidi(midi,a.atoms),row.meaning,row.text);
}
assert.equal(legacy.cases.length,36);
const wait='CMP:e17374fbc08546afa196b2cd';
let pairs=0;
async function hear(text,{state=1,kind='exact',value='3',predicate=wait,role='actor',scopes=['time_before_speech'],negative=false,answers={}}={}){
 const plan=storyReading(text+' ['+state+']',a,{answers});assert(plan?.events,text+' '+JSON.stringify(plan));
 const scored=await scoreStory(plan,a),m=decodeStoryMidi(scored.midi,a.atoms),e=m.events[0];
 assert.equal(m.runtime_state,state);assert.equal(m.speech_act,'assertion');assert.equal(m.entities.length,1);
 assert.equal(m.entities[0].identity.reference_mode,'nominal_class');assert(m.entities[0].plural);
 assert.equal(m.events.length,1);assert.deepEqual(m.relations,[]);assert.equal(e.predicate,predicate);
 assert.deepEqual(e.quantifier,{kind,value});assert.equal(e.negated_quantifier,negative);assert.deepEqual(e.scopes,scopes);
 assert.deepEqual(e.arguments,[{role,entity:0,properties:[]}]);assert(!scored.description.includes('[object Object]'));
 const chords=compactChordMidi(scored.midi,a.atoms);
 assert.deepEqual(decodeStoryMidi(expandChordMidi(chords,a.atoms),a.atoms),m);
 assert.deepEqual((await readSongLine(chords,a.atoms,a.compounds,true)).meaning,m);
 pairs++;return {midi:scored.midi,meaning:m,plan};
}
for(const state of [0,1,2]){
 for(const [prefix,kind] of [['Exactly','exact'],['At least','at_least'],['At most','at_most']])
  for(const value of ['0','1','2','3','100'])await hear(prefix+' '+value+' '+(value==='1'?'worker':'workers')+' waited.',{state,kind,value});
 for(const [text,scopes,negative=false,answers={}] of [
  ['Exactly three workers wait.',[]],['Exactly three workers will wait.',['time_after_speech']],
  ['Exactly three workers did not wait.',['time_before_speech','negation']],
  ['Not exactly three workers waited.',['time_before_speech'],true],
  ['Not exactly three workers did not wait.',['time_before_speech','negation'],true],
  ['Exactly three workers might not wait.',['modality_possible','negation']],
  ['Exactly three workers cannot wait.',['negation','ability']],
  ['Exactly three workers must wait.',['modality_obligated'],false,{requirement0:'obligated'}],
  ['Exactly three workers must wait.',['modality_necessary'],false,{requirement0:'necessary'}]
 ])await hear(text,{state,scopes,negative,answers});
 for(const [text,predicate,role,kind='exact',value='3'] of [
  ['Exactly three robots arrived.','MOV:110','actor'],
  ['Exactly three gates were closed.','CMP:82a697e83c845e4a7b38b53e','bearer'],
  ['Exactly three hatches closed.','CMP:9a954f78879ed70ce262bdc5','bearer'],
  ['At most two records were stored.','DAT:000','bearer','at_most','2'],
  ['Exactly three daxes waited.',wait,'actor']
 ])await hear(text,{state,predicate,role,kind,value});
 for(const kind of ['exact','at_least'])await hear('Three workers waited.',{state,kind,answers:{cardinality0:kind}});
}
const forward=await hear('Exactly three workers waited.');
const spelling=await hear('Exactly 0003 workers waited.');assert.equal(hash(forward.midi),hash(spelling.midi));
const single=await hear('Exactly one worker waits.',{value:'1',scopes:[]});
assert((await scoreStory(single.plan,a)).description.includes('1 member,'));
assert.equal(storyReading('Three workers waited.',a).question.key,'cardinality0');
assert(storyReading('Three workers waited.',a,{answers:{cardinality0:'other'}}).unsupported);
assert.equal(await scoreSongText('Three workers waited.',a,()=>{throw Error('Unchosen count must not score');}),null);
for(const text of [
 'Both workers saved the file.','Exactly three tired workers waited.','Exactly three glimmerwise workers waited.',
 'Exactly three workers frightened Nora.','Exactly three workers were afraid.',
 'Exactly three workers kept the hatch closed.','Exactly three workers waited and Nora arrived.',
 'Exactly three workers waited. They arrived.','Exactly three workers waited yesterday.',
 'Did exactly three workers wait?','Exactly three workers glimmered.','Exactly zero worker waited.',
 'Exactly '+('1'.repeat(1025))+' workers waited.'
]){
 assert(!storyReading(text,a,{answers:{cardinality0:'exact'}})?.events,text);
 assert.equal(await scoreSongText(text,a,()=>{throw Error('Unsupported count must not score');}),null,text);
}
assert(storyReading('Exactly three workers waited.',a,{preferences:[{forms:['wait','waits','waited'],root:'DAT:000'}]})?.unsupported);
assert(storyReading('Exactly three workers might wait.',a,{preferences:[{forms:['wait'],root:'MIN:111'}]})?.unsupported);
assert(storyReading('Exactly three workers waited.',a,{preferences:[{forms:['wait'],root:'MIN:111'}]})?.unsupported);
assert(validStoryCardinality({kind:'exact',value:'1'.repeat(1024)}));
for(const q of [{kind:'exact',value:'03'},{kind:'exact',value:3},{kind:'all',value:'3'},{kind:'exact',value:'-1'},{kind:'exact',value:'1',extra:true}])assert(!validStoryCardinality(q));
// Domain semantics: count members satisfying this predicate, not every member,
// and distinguish a negative count from a count of negative predicates.
const members=[true,true,false,false].map((predicate,i)=>({id:'worker'+i,restriction:true,predicate}));
members.push({id:'outside',restriction:false,predicate:true});
const model=options=>evaluateQuantifiedPredication({quantifier:'exact',value:'3',members,domainComplete:true,...options}).truth;
assert.equal(model({propositionNegated:true}),true);assert.equal(model({predicateNegated:true}),false);
assert.equal(model({value:'2'}),true);assert.equal(model({quantifier:'at_least',value:'2'}),true);
assert.equal(model({quantifier:'at_most',value:'1'}),false);
assert.equal(model({value:'2',domainComplete:false}),null);
assert.equal(model({quantifier:'at_least',value:'0',domainComplete:false}),true);
// Mutate the performed MIDI while keeping syntactically valid musical frames.
const options={allowDraftInformationPassage:true,allowDraftQuantified:true};
const observed=decodeStrictMusicMidi(forward.midi,a.atoms,options),timeline=notesFromMidi(forward.midi);
const token=name=>observed.tokens.find(t=>t.marker===name);
const pitchPath=name=>name.startsWith('counted_')?quantifiedMusicEvent(name,60).address_absolute_midi:grammarMarker({performance:{anchor_midi:60}},'test',name).address_absolute_midi;
function replaceMarkers(replacements){
 let notes=timeline.notes.map(n=>({...n}));
 for(const [t,name]of replacements){const pitches=pitchPath(name);let count=0;notes=notes.map(n=>n.start_tick>=t.start_tick&&n.end_tick<=t.end_tick?{...n,midi:pitches[count++]}:n);assert.equal(count,pitches.length);}
 const bytes=midiFromNoteTimeline(notes,timeline.division,timeline.tempos[0].value);decodeStrictMusicMidi(bytes,a.atoms,options);return bytes;
}
const restrictionDigit=observed.tokens[observed.tokens.indexOf(token('counted_restriction_open'))+1];
for(const changed of [
 [[restrictionDigit,'digit_1']],
 [[token('counted_reference_0'),'counted_reference_1']],
 [[token('role_actor_open'),'role_bearer_open'],[token('role_actor_close'),'role_bearer_close']]
])assert.throws(()=>decodeStoryMidi(replaceMarkers(changed),a.atoms),/Invalid|Unsupported|malformed/);
// A nested ordinary quantifier must not overwrite and discard the outer count.
function nestedQuantifier(name){
 const frame=side=>name==='story_few'?informationFrame(name+'_'+side,60):grammarMarker({performance:{anchor_midi:60}},'nested',name+'_'+side);
 const bodyStart=observed.tokens[observed.tokens.indexOf(token('counted_predicate_open'))+1].start_tick;
 const insertions=[{at:bodyStart,event:frame('open')},{at:token('counted_predicate_close').start_tick,event:frame('close')}];
 let notes=timeline.notes.map(n=>({...n}));
 for(const {at,event} of insertions.sort((x,y)=>y.at-x.at)){
  const duration=Math.round(event.note_duration_beats*timeline.division),pitches=event.address_absolute_midi;
  const span=duration*pitches.length+Math.round(event.boundary_after_beats*timeline.division);
  notes=notes.map(n=>n.start_tick>=at?{...n,start_tick:n.start_tick+span,end_tick:n.end_tick+span}:n);
  notes.push(...pitches.map((midi,i)=>({...timeline.notes[0],midi,start_tick:at+i*duration,end_tick:at+(i+1)*duration})));
 }
 const bytes=midiFromNoteTimeline(notes,timeline.division,timeline.tempos[0].value);
 decodeStrictMusicMidi(bytes,a.atoms,options);return bytes;
}
for(const name of ['quantifier_all','quantifier_none','story_few'])
 assert.throws(()=>decodeStoryMidi(nestedQuantifier(name),a.atoms),/Invalid|Unsupported|malformed/,name);
const changedCount=decodeStoryMidi(replaceMarkers([[token('digit_3'),'digit_4']]),a.atoms);
assert.deepEqual(changedCount.events[0].quantifier,{kind:'exact',value:'4'});assert.notDeepEqual(changedCount,forward.meaning);
console.log(`PASS ${pairs} counted-story melody/chord pairs; 36 earlier performances exact; count/predicate scope, class-member binding, ordered modifiers and runtime 0/1/2; six malformed performed bindings/scopes rejected and an altered count recovered distinctly.`);

