import assert from 'node:assert/strict';
import fs from 'node:fs';
import {createHash} from 'node:crypto';
import {storyReading} from '../site/translator/story_readings.mjs';
import {scoreStory,decodeStoryMidi} from '../site/translator/story_music.mjs';
import {scoreSongText} from '../site/translator/song_lines.mjs';
import {compactChordMidi,expandChordMidi} from '../site/translator/compact_chords.mjs';
import {readSongLine} from '../site/translator/song_readback.mjs';
import {encodeName} from '../site/translator/names.mjs';
import {decodeStrictMusicMidi} from '../site/translator/strict_music_decoder.mjs';
import {notesFromMidi,midiFromNoteTimeline} from '../site/translator/performance_codec.mjs';
import {informationFrame,informationPassageFrames} from '../site/translator/information_passage_frames.mjs';
import {grammarMarker} from '../site/translator/scheduler.mjs';
const authority=JSON.parse(fs.readFileSync(new URL('../site/translator/data/index.json',import.meta.url)));
const hash=b=>createHash('sha256').update(b).digest('hex');
const legacy=JSON.parse(fs.readFileSync(new URL('./bounded_until_legacy_2026_12_01.json',import.meta.url)));
assert.equal(legacy.cases.length,123);
const pinnedMarkers=new Set(legacy.frames.map(f=>f.marker));
assert.deepEqual(informationPassageFrames().filter(f=>pinnedMarkers.has(f.marker)),legacy.frames);
assert.deepEqual(informationPassageFrames().filter(f=>f.marker.startsWith('story_until_')),['open','close'].map((side,i)=>({marker:'story_until_'+side,path:[0,i?23:-23,32,i?23:-23,0]})));
for(const row of legacy.cases){
 const {midi}=await scoreStory(storyReading(row.text,authority,{answers:row.answers}),authority);
 assert.equal(hash(midi),row.melody_sha256,row.text);assert.equal(hash(compactChordMidi(midi,authority.atoms)),row.chords_sha256,row.text);
 assert.deepEqual(decodeStoryMidi(midi,authority.atoms),row.meaning,row.text);
}
const keep='CMP:cac584a394535e4912c75b5a',stay='CMP:ec3a1fad0ed828279e948372',wait='CMP:e17374fbc08546afa196b2cd';
const closed='CMP:82a697e83c845e4a7b38b53e',open='CMP:3c7e1b60fb3087e942be4555',anger='CMP:cb08e472d5553618f3c93a4b';
const name=s=>[s,'name'],noun=s=>[s,'definite_nominal'];
const lefts=[
 {text:'Nora kept the gate closed',predicate:keep,roles:['cause','bearer'],condition:closed,names:[name('Nora'),noun('gate')]},
 {text:'The gate stayed closed',predicate:stay,roles:['bearer'],condition:closed,names:[noun('gate')]},
 {text:'Nora waited',predicate:wait,roles:['actor'],names:[name('Nora')]},
 {text:'Nora stayed angry',predicate:stay,roles:['bearer'],condition:anger,names:[name('Nora')]},
 {text:'Nora kept the gate cold',predicate:keep,roles:['cause','bearer'],condition:{contextual_norm:'cold'},names:[name('Nora'),noun('gate')],answers:{condition0:'physical'}},
 {text:'The gate remained open',predicate:stay,roles:['bearer'],condition:open,names:[noun('gate')]}
];
const rights=[
 {text:'Mira arrived',predicate:'MOV:110',roles:['actor'],names:[name('Mira')]},
 {text:'Mira left the archive',predicate:'MOV:100',roles:['actor','source'],names:[name('Mira'),noun('archive')]},
 {text:'Mira found the file',predicate:'CMP:ec01f9b5c6eb3c5483bc3b72',roles:['experiencer','target'],names:[name('Mira'),noun('file')]},
 {text:'Mira opened the hatch',predicate:'CMP:0b0461b1975240868e0bed8d',roles:['cause','bearer'],names:[name('Mira'),noun('hatch')]},
 {text:'the hatch closed',predicate:'CMP:9a954f78879ed70ce262bdc5',roles:['bearer'],names:[noun('hatch')]},
 {text:'Mira closed the hatch',predicate:'CMP:3019a12938289fa9f3a23237',roles:['cause','bearer'],names:[name('Mira'),noun('hatch')]},
 {text:'Mira saved the record',predicate:'CMP:58cfa479709294b9809be1b7',roles:['actor','target'],names:[name('Mira'),noun('record')]},
 {text:'Mira copied the record',predicate:'CMP:9ea919967152aa85bc1c7169',roles:['actor','target'],names:[name('Mira'),noun('record')]}
];
const event=(row,offset)=>({predicate:row.predicate,arguments:row.roles.map((role,i)=>({role,entity:offset+i,properties:[]})),
 scopes:['time_before_speech'],quantifier:null,negated_quantifier:false,...(row.condition?{condition:row.condition}:{})});
let pairs=0;
async function hear(left,right,{state=1,text=left.text+' until '+right.text+'.',answers={},entityNames=[...left.names,...right.names],argumentsOverride}={}){
 const plan=storyReading(text+' ['+state+']',authority,{answers:{...left.answers,...answers}});assert(plan?.events,text+' '+JSON.stringify(plan));
 const scored=await scoreStory(plan,authority),heard=decodeStoryMidi(scored.midi,authority.atoms);
 assert.deepEqual(heard,scored.meaning);assert.equal(heard.profile,'EZ-STORY-1');
 assert.deepEqual(heard.entities,await Promise.all(entityNames.map(async([label,mode])=>({identity:{kind:'phonemic',reference_mode:mode,phonemes:(await encodeName(label)).phonemes,instance_code:null},plural:false,owner:null}))));
 const expected=[event(left,0),event(right,left.names.length)];
 if(argumentsOverride)argumentsOverride.forEach((args,i)=>{if(args)expected[i].arguments=args});
 assert.deepEqual(heard.events,expected,text);assert.deepEqual(heard.relations,[{kind:'until',events:[0,1]}]);
 assert.equal(heard.runtime_state,state);assert.equal(heard.speech_act,'assertion');
 assert(scored.description.includes('Whether that state or activity continues afterward is left open'));assert(!scored.description.includes('[object Object]'));
 const chords=compactChordMidi(scored.midi,authority.atoms);
 assert.deepEqual(decodeStoryMidi(expandChordMidi(chords,authority.atoms),authority.atoms),heard);
 assert.deepEqual((await readSongLine(chords,authority.atoms,authority.compounds,true)).meaning,heard);
 pairs++;return {...scored,plan,heard};
}
for(const state of [0,1,2])for(const left of lefts)for(const right of rights)await hear(left,right,{state});
const originalLeft={...lefts[0],text:'Nora kept the hatch closed',names:[name('Nora'),noun('hatch')]};
const original=await hear(originalLeft,rights[0]);
const shut=await hear(originalLeft,rights[0],{text:'Nora kept the hatch shut until Mira arrived.'});assert.equal(hash(shut.midi),hash(original.midi));
for(const state of [0,1,2]){
 await hear(originalLeft,rights[0],{state,text:'Nora kept the hatch closed until they arrived.',answers:{subject1:'0'},entityNames:originalLeft.names,argumentsOverride:[null,[{role:'actor',entity:0,properties:[]}]]});
 await hear({...originalLeft,text:'Mira kept the hatch closed',names:[name('Mira'),noun('hatch')]},{...rights[0],text:'Nora arrived',names:[name('Nora')]},{state});
}
const before=await scoreStory(storyReading('Nora kept the hatch closed before Mira arrived.',authority),authority);
assert.deepEqual(before.meaning.events,original.meaning.events);assert.notDeepEqual(before.meaning.relations,original.meaning.relations);
assert.notEqual(hash(before.midi),hash(original.midi));
// An independent interval model distinguishes continuity to the endpoint from
// an earlier maintenance episode, and asserts no state at or after the boundary.
function untilTruth({start,endpoint,samples,completed=true}){
 if(!completed||start===null||endpoint===null||start>=endpoint)return null;
 const during=samples.filter(x=>x.time>=start&&x.time<endpoint);
 if(!during.length)return null;return during.every(x=>x.holds);
}
const context={start:1,endpoint:4,samples:[1,2,3,4,5].map(time=>({time,holds:true}))};
assert.equal(untilTruth(context),true);
assert.equal(untilTruth({...context,samples:context.samples.map(x=>x.time>=4?{...x,holds:false}:x)}),true);
const gap={...context,samples:context.samples.map(x=>x.time===3?{...x,holds:false}:x)};
assert.equal(untilTruth(gap),false);assert(gap.samples.some(x=>x.time<gap.endpoint&&x.holds),'An earlier episode alone does not imply until');
for(const change of [{completed:false},{start:null},{endpoint:null},{start:4},{start:5}])assert.equal(untilTruth({...context,...change}),null);
for(const text of [
 'Nora did not keep the hatch closed until Mira arrived.','Nora kept the hatch closed until Mira did not arrive.',
 'Nora will keep the hatch closed until Mira arrives.','Nora might keep the hatch closed until Mira arrived.',
 'Keep the hatch closed until Mira arrives.','Did Nora keep the hatch closed until Mira arrived?',
 'Nora kept the hatch closed until Mira arrived yesterday.','Nora kept the hatch closed until arriving.',
 'Until Mira arrived, Nora kept the hatch closed.','Nora kept the hatch closed until Mira waited.',
 'Nora waited until Mira left.','Nora kept the hatch closed until Mira was angry.',
 'Nora copied the file until Mira arrived.','Both workers waited until Mira arrived.',
 'Nora kept the hatch closed until Mira arrived. Latch waited.','Nora waited until Mira arrived and Latch returned.'
]){
 assert(!storyReading(text,authority)?.events,text);
 assert.equal(await scoreSongText(text,authority,()=>{throw Error('Unsupported until must not score');}),null,text);
}
for(const [text,forms]of [['Nora waited until Mira arrived.',['wait']],['Nora waited until Mira arrived.',['arrive']],['Nora kept the hatch closed until Mira arrived.',['keep']]])
 assert(storyReading(text,authority,{preferences:[{forms,root:'MIN:111'}]})?.unsupported,text+' '+forms);
for(const change of [
 p=>p.relations[0].events=[1,0],p=>p.relations[0].events=[0,0],p=>p.relations[0].events=['0','1'],p=>p.relations[0].afterward='closed',
 p=>p.events[0].scopes=['time_after_speech'],p=>p.events[1].scopes.push('negation'),p=>p.events[1].condition=null,
 p=>p.events[0].quantifier='all',p=>p.act='question',p=>p.events[1].arguments[0].role='bearer'
]){const plan=structuredClone(original.plan);change(plan);await assert.rejects(()=>scoreStory(plan,authority),/Invalid bounded-until/);}
for(const kind of ['while','unknown','']){const plan=structuredClone(original.plan);plan.relations[0].kind=kind;await assert.rejects(()=>scoreStory(plan,authority),/Unsupported story relation/);}
const options={allowDraftInformationPassage:true,allowDraftQuantified:true};
function replaceMarkers(bytes,replacements){
 const observation=decodeStrictMusicMidi(bytes,authority.atoms,options),timeline=notesFromMidi(bytes);
 let notes=timeline.notes.map(n=>({...n}));
 for(const [find,name]of replacements){
  const token=typeof find==='function'?find(observation.tokens):observation.tokens.find(t=>t.marker===find);assert(token);
  const e=name.startsWith('story_')?informationFrame(name,60):grammarMarker({performance:{anchor_midi:60}},'mutation',name);
  let count=0;notes=notes.map(n=>n.start_tick>=token.start_tick&&n.end_tick<=token.end_tick?{...n,midi:e.address_absolute_midi[count++]}:n);
  assert.equal(count,e.address_absolute_midi.length);
 }
 const result=midiFromNoteTimeline(notes,timeline.division,timeline.tempos[0].value);decodeStrictMusicMidi(result,authority.atoms,options);return result;
}
const asBefore=replaceMarkers(original.midi,[['story_until_open','story_before_open'],['story_until_close','story_before_close']]);
assert.deepEqual(decodeStoryMidi(asBefore,authority.atoms),before.meaning);
const badIndex=replaceMarkers(original.midi,[[tokens=>tokens[tokens.findIndex(t=>t.marker==='story_until_open')+1],'digit_1']]);
const badTime=replaceMarkers(original.midi,[['time_before_speech_open','time_after_speech_open'],['time_before_speech_close','time_after_speech_close']]);
for(const bytes of [badIndex,badTime])assert.throws(()=>decodeStoryMidi(bytes,authority.atoms),/Invalid|Unsupported|malformed/);
for(const text of ['Nora saved the file before Mira arrived.','Nora kept the hatch closed before Mira was angry.','Nora kept the hatch closed before Mira did not arrive.']){
 const scored=await scoreStory(storyReading(text,authority),authority);
 const bytes=replaceMarkers(scored.midi,[['story_before_open','story_until_open'],['story_before_close','story_until_close']]);
 assert.throws(()=>decodeStoryMidi(bytes,authority.atoms),/Invalid|Unsupported|malformed/,text);
}
console.log(`PASS ${pairs} bounded-until melody/chord pairs; 123 earlier performances and 48 frames exact; interval/end-point/afterward contrasts, neutral reference, scope rejection and runtime 0/1/2; five invalid performed relations rejected, before recovered distinctly, and unknown relation kinds cannot become and.`);
