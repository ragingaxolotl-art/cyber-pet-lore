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
const legacy=JSON.parse(fs.readFileSync(new URL('./reduced_temporal_legacy_2026_12_01.json',import.meta.url)));
for(const row of legacy.cases){
 const {midi}=await scoreStory(storyReading(row.text,a,{answers:row.answers}),a);
 assert.equal(hash(midi),row.melody_sha256,row.text);
 assert.equal(hash(compactChordMidi(midi,a.atoms)),row.chords_sha256,row.text);
 assert.deepEqual(decodeStoryMidi(midi,a.atoms),row.meaning,row.text);
}
assert.equal(legacy.cases.length,24);
const save='CMP:58cfa479709294b9809be1b7',copy='CMP:9ea919967152aa85bc1c7169',fear='CMP:3b516d312d103e8fdf372983';
const wait='CMP:e17374fbc08546afa196b2cd',close='CMP:3019a12938289fa9f3a23237',tired='CMP:3c13b9c619d95f1c40ea5da5';
const closed='CMP:82a697e83c845e4a7b38b53e',erase='erase_stored_object';
const rows=[
 {first:'Nora saved the record',reduced:'deleting the copy',finite:'Nora deleted the copy',predicates:[save,erase],args:[['actor',0],['target',2]],answers:{information1:'stored'}},
 {first:'The tired worker saved the record',reduced:'closing the hatch',finite:'the worker closed the hatch',predicates:[save,close],args:[['cause',0],['bearer',2]],properties:[tired]},
 {first:'Nora scared Mira',reduced:'leaving the room',finite:'Nora left the room',predicates:[fear,'MOV:100'],args:[['actor',0],['source',2]]},
 {first:'We waited',reduced:'shutting the hatch',finite:'we shut the hatch',predicates:[wait,close],args:[['cause',0],['bearer',1]],plural:true,finiteAnswers:{tense1:'past'}},
 {first:'We saved the record',reduced:'putting the box at the shelf',finite:'we put the box at the shelf',predicates:[save,'CMP:64574c1a25d72a89aafc46ef'],args:[['actor',0],['target',2],['destination',3]],plural:true,finiteAnswers:{tense1:'past'}},
 {first:'The program copied the record',reduced:'saving the copy',finite:'the program saved the copy',predicates:[copy,save],args:[['actor',0],['target',2]],answers:{information1:'stored'}},
 {first:'Nora recalled the route',reduced:'scaring Mira',finite:'Nora scared Mira',predicates:['CMP:aa39f8fdd0d04ee37348de05',fear],args:[['cause',0],['experiencer',2]],answers:{retrieval0:'retrieval'}},
 {first:'Nora saved the record',reduced:'moving',finite:'Nora moved',predicates:[save,'MOV:120'],args:[['actor',0]]},
 {first:'Nora waited',reduced:'lowering the box',finite:'Nora lowered the box',predicates:[wait,'CMP:92464b1ea3c632b343340a05'],args:[['actor',0],['target',1]]},
 {first:'Nora waited',reduced:'filling the box',finite:'Nora filled the box',predicates:[wait,'CMP:8732bb43e880fb058158e27d'],args:[['actor',0],['target',1]]},
 {first:'Nora saved the record',reduced:'keeping the hatch closed',finite:'Nora kept the hatch closed',predicates:[save,'CMP:cac584a394535e4912c75b5a'],args:[['cause',0],['bearer',2]],condition:closed},
 {first:'Nora saved the record',reduced:'staying tired',finite:'Nora stayed tired',predicates:[save,'CMP:ec3a1fad0ed828279e948372'],args:[['bearer',0]],condition:tired},
 {first:'Nora was frightened by Mira',reduced:'leaving the room',finite:'Nora left the room',predicates:[fear,'MOV:100'],args:[['actor',0],['source',2]],passive:true},
 {first:'I saved the record',reduced:'deleting it',finite:'I deleted it',predicates:[save,erase],args:[['actor',0],['target',1]],speaker:true}
];
let pairs=0;
for(const row of rows)for(const link of ['before','after'])for(const state of [0,1,2]){
 const text=row.first+' '+link+' '+row.reduced+'. ['+state+']',answers={...row.answers};
 const unresolved=storyReading(text,a,{answers});
 if(link==='before'){assert.equal(unresolved?.question?.key,'temporalClause1',text);answers.temporalClause1='past_shared';}
 else assert(unresolved?.events,text+' '+JSON.stringify(unresolved));
 const plan=storyReading(text,a,{answers});assert(plan?.events,text+' '+JSON.stringify(plan));
 const {midi}=await scoreStory(plan,a),meaning=decodeStoryMidi(midi,a.atoms);
 assert.equal(meaning.runtime_state,state);assert.equal(meaning.speech_act,'assertion');
 assert.deepEqual(meaning.events.map(e=>e.predicate),row.predicates,text);
 assert(meaning.events.every(e=>JSON.stringify(e.scopes)===JSON.stringify(['time_before_speech'])),text);
 assert.deepEqual(meaning.events[1].arguments,row.args.map(([role,entity])=>({role,entity,properties:[]})),text);
 assert.deepEqual(meaning.events[0].arguments[0].properties,row.properties||[],text);
 if(row.passive)assert.deepEqual(meaning.events[0].arguments.map(x=>x.entity),[1,0]);
 assert.equal(meaning.events[1].condition,row.condition);
 assert.deepEqual(meaning.relations,[{kind:'before',events:link==='before'?[0,1]:[1,0]}]);
 if(row.plural){assert.equal(meaning.entities[0].plural,true);assert.deepEqual(meaning.entities[0].identity,{kind:'deictic',role:'speaker_group'});}
 if(row.speaker)assert.deepEqual(meaning.entities[0].identity,{kind:'deictic',role:'speaker'});
 const chords=compactChordMidi(midi,a.atoms);
 assert.deepEqual(decodeStoryMidi(expandChordMidi(chords,a.atoms),a.atoms),meaning);
 assert.deepEqual((await readSongLine(chords,a.atoms,a.compounds,true)).meaning,meaning);
 const baseline=storyReading(row.first+' '+link+' '+row.finite+'. ['+state+']',a,{answers:{...row.answers,...row.finiteAnswers}});
 assert(baseline?.events,text+' finite '+JSON.stringify(baseline));
 const old=await scoreStory(baseline,a);assert.equal(hash(midi),hash(old.midi),text+' exact finite-clause performance');
 pairs++;
}
const original='Nora saved the record before deleting the copy.';
assert.equal(storyReading(original,a).question.key,'temporalClause1');
assert(storyReading(original,a,{answers:{temporalClause1:'other'}}).unsupported);
assert.equal(storyReading(original,a,{answers:{temporalClause1:'past_shared'}}).question.key,'information1');
assert(!storyReading(original,a,{answers:{temporalClause1:'past_shared',information1:'other'}})?.events);
assert.equal(await scoreSongText(original,a,()=>{throw Error('Unchosen meaning must not score');}),null);
const neutral=storyReading('Nora waited. They saved the record before deleting the copy.',a,{answers:{temporalClause2:'past_shared',information2:'stored'}});
assert(neutral?.events);assert.deepEqual(neutral.events.map(e=>e.arguments[0].entity),[0,0,0]);
const neutralMidi=(await scoreStory(neutral,a)).midi;
assert.deepEqual(decodeStoryMidi(neutralMidi,a.atoms).events.map(e=>e.arguments[0].entity),[0,0,0]);
const personal=storyReading(original,a,{preferences:[{forms:['delete','deletes','deleted','deleting'],root:'DAT:111'}],answers:{temporalClause1:'past_shared',information1:'stored'}});
assert(personal?.unsupported,'A personal meaning must not be replaced by the builtin deletion meaning');
for(const text of [
 'Nora saves the record before deleting the copy.',
 'Nora will save the record before deleting the copy.',
 'Nora might save the record before deleting the copy.',
 'Nora did not save the record before deleting the copy.',
 'Every worker saved the record before deleting the copy.',
 'Did Nora save the record before deleting the copy?',
 'Before deleting the copy, Nora saved the record.',
 'Nora saved the record before not deleting the copy.',
 'Nora saved the record before being frightened by Mira.',
 'Nora saved the record before glimmering the copy.',
 'Nora saved the record before deleting the copy again.',
 'Nora saved the record before deleting the copy now.',
 'Nora saved the record before deleting the copy tomorrow.',
 'Nora saved the record before putting the box on the shelf.'
]){
 assert(!storyReading(text,a,{answers:{temporalClause1:'past_shared',information1:'stored'}})?.events,text);
 assert.equal(await scoreSongText(text,a,()=>{throw Error('Unsupported clause must not score');}),null,text);
}
console.log(`PASS ${pairs} reduced-temporal melody/chord pairs and exact equivalent finite-clause performances; 24 earlier performances unchanged; original subject, objects, past order, neutral references, runtime 0/1/2 and clarification boundaries preserved.`);

