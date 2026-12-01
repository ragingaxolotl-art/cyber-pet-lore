import assert from 'node:assert/strict';
import fs from 'node:fs';
import {createHash} from 'node:crypto';
import {storyReading} from '../site/translator/story_readings.mjs';
import {scoreStory,decodeStoryMidi} from '../site/translator/story_music.mjs';
import {scoreSongText} from '../site/translator/song_lines.mjs';
import {readSongLine} from '../site/translator/song_readback.mjs';
import {composeNamedSentence} from '../site/translator/sentences.mjs';
import {decodeFeltConditionMidi} from '../site/translator/felt_decoder.mjs';
import {midiFromFormal} from '../site/translator/engine.mjs';
import {decodeStrictMusicMidi} from '../site/translator/strict_music_decoder.mjs';
import {compactChordMidi,expandChordMidi} from '../site/translator/compact_chords.mjs';
import {notesFromMidi,midiFromNoteTimeline} from '../site/translator/performance_codec.mjs';
const a=JSON.parse(fs.readFileSync(new URL('../site/translator/data/index.json',import.meta.url)));
const fear='CMP:c3f2bafbd6b9f7374885936e',caused='CMP:3b516d312d103e8fdf372983',stay='CMP:ec3a1fad0ed828279e948372';
const closed='CMP:82a697e83c845e4a7b38b53e',tired='CMP:3c13b9c619d95f1c40ea5da5';
const hash=b=>createHash('sha256').update(b).digest('hex');
const load=id=>a.compound_plans[id]?.required_roles.length?{authority:a}:JSON.parse(fs.readFileSync(new URL('../site/translator/'+a.resolution_files[id],import.meta.url))).variants['assertion:1'];
let pairs=0;
async function hear(text,{predicate=caused,state=1,scopes=[],roles=predicate===fear?['experiencer']:['cause','experiencer'],entities=roles.map((_,i)=>i),properties=roles.map(()=>[]),answers={},act='assertion',q=null,negative=false,condition}={}){
 const input=text+' ['+state+']',plan=storyReading(input,a,{answers});assert(plan?.events,input+' '+JSON.stringify(plan));
 const {midi}=await scoreStory(plan,a),meaning=decodeStoryMidi(midi,a.atoms),event=meaning.events[0];
 assert.equal(event.predicate,predicate,input);assert.deepEqual(event.scopes,scopes,input);
 assert.deepEqual(event.arguments,roles.map((role,i)=>({role,entity:entities[i],properties:properties[i]})),input);
 assert.equal(event.quantifier,q);assert.equal(event.negated_quantifier,negative);assert.deepEqual(event.condition,condition);
 assert.equal(meaning.runtime_state,state);assert.equal(meaning.speech_act,act);
 const chords=compactChordMidi(midi,a.atoms),expanded=expandChordMidi(chords,a.atoms);
 assert.deepEqual(decodeStoryMidi(expanded,a.atoms),meaning,input);
 const notes=b=>notesFromMidi(b).notes.map(n=>[n.midi,n.start_tick,n.end_tick]);assert.deepEqual(notes(expanded),notes(midi),input);
 assert.deepEqual((await readSongLine(chords,a.atoms,a.compounds,true)).meaning,meaning,input);
 pairs++;return {meaning,midi,plan};
}
const causalCases=[
 ['The closed hatch frightened Nora.',{scopes:['time_before_speech'],properties:[[closed],[]]}],
 ['Nora frightens Mira.'],['Mira scares Nora.'],['We frighten Mira.'],
 ['The fearful child scares Nora.',{properties:[[fear],[]]}],
 ['Nora frightens the fearful child.',{properties:[[],[fear]]}],
 ['Nora did not scare Mira.',{scopes:['time_before_speech','negation']}],
 ['Nora is frightening Mira.',{scopes:['aspect_ongoing']}],
 ['Nora was not scaring Mira.',{scopes:['time_before_speech','negation','aspect_ongoing']}],
 ['Nora might not frighten Mira.',{scopes:['modality_possible','negation']}],
 ['Nora cannot frighten Mira.',{scopes:['negation','ability']}],
 ['Nora will scare Mira.',{scopes:['time_after_speech']}],
 ['Does Nora frighten Mira?',{act:'question'}],
 ['Did Mira not scare Nora?',{act:'question',scopes:['time_before_speech','negation']}],
 ['Do not frighten the child.',{act:'command',scopes:['negation']}],
 ['Nora was frightened by Mira.',{entities:[1,0],scopes:['time_before_speech']}],
 ['The child might be scared by Nora.',{entities:[1,0],scopes:['modality_possible']}],
 ['The child is being frightened by Nora.',{entities:[1,0],scopes:['aspect_ongoing']}],
 ['Nora must not frighten Mira.',{answers:{requirement0:'obligated'},scopes:['modality_obligated','negation']}],
 ['Nora does not have to scare Mira.',{answers:{requirement0:'necessary'},scopes:['negation','modality_necessary']}],
 ['The hatch might frighten the child tomorrow.',{answers:{timeScope0:'event'},scopes:['modality_possible','time_next_day']}],
 ['The hatch might frighten the child tomorrow.',{answers:{timeScope0:'claim'},scopes:['time_next_day','modality_possible']}],
 ['Every worker frightens Nora.',{q:'all'}],['No worker scares Nora.',{q:'none'}],['Not every worker frightens Nora.',{q:'all',negative:true}]
];
const stateCases=[
 ['Nora is afraid.'],['The child is fearful.'],['I am not afraid.',{scopes:['negation']}],
 ['We were fearful.',{scopes:['time_before_speech']}],['Nora might not be afraid.',{scopes:['modality_possible','negation']}],
 ['Is the child afraid?',{act:'question'}],['Nora needs to be afraid.',{scopes:['modality_necessary']}],
 ['Nora must not be afraid.',{answers:{requirement0:'obligated'},scopes:['modality_obligated','negation']}],
 ['Nora does not have to be fearful.',{answers:{requirement0:'necessary'},scopes:['negation','modality_necessary']}],
 ['Every child is afraid.',{q:'all'}],['No child is fearful.',{q:'none'}],['Not every worker is afraid.',{q:'all',negative:true}],
 ['The tired child is afraid.',{properties:[[tired]]}]
];
for(const state of [0,1,2]){
 for(const [text,options={}] of causalCases)await hear(text,{state,...options});
 for(const [text,options={}] of stateCases)await hear(text,{state,predicate:fear,...options});
 await hear('Nora is still afraid.',{state,predicate:stay,roles:['bearer'],condition:fear,answers:{continuation0:'continued'}});
 const group=await hear('Every child does not frighten Nora.',{state,q:'all',answers:{quantityScope0:'each'},scopes:['negation']});
 assert.equal(group.meaning.entities[0].identity.reference_mode,'nominal_class');
 await hear('Every child does not frighten Nora.',{state,q:'all',negative:true,answers:{quantityScope0:'not_all'}});
 const paragraph=await hear('Nora is afraid. They frighten Mira.',{state,predicate:fear});
 assert.deepEqual(paragraph.meaning.events[1],{predicate:caused,arguments:[{role:'cause',entity:0,properties:[]},{role:'experiencer',entity:1,properties:[]}],scopes:[],quantifier:null,negated_quantifier:false});
 const conditional=await hear('If Nora is afraid, Mira scares Eli.',{state,predicate:fear});
 assert.deepEqual(conditional.meaning.relations,[{kind:'condition',events:[0,1]}]);
 assert.deepEqual(conditional.meaning.events[1].arguments.map(a=>[a.role,a.entity]),[['cause',1],['experiencer',2]]);
 const command=await hear('Do not frighten the child.',{state,act:'command',scopes:['negation']});
 assert.deepEqual(command.meaning.entities[0].identity,{kind:'deictic',role:'addressee'});
}
const forward=await hear('Nora frightened Mira.',{scopes:['time_before_speech']}),reverse=await hear('Mira frightened Nora.',{scopes:['time_before_speech']});
assert.notEqual(hash(forward.midi),hash(reverse.midi));
assert.deepEqual(forward.meaning.entities.map(e=>e.identity),reverse.meaning.entities.map(e=>e.identity).reverse());
const passive=await hear('Mira was frightened by Nora.',{scopes:['time_before_speech'],entities:[1,0]});
for(const role of ['cause','experiencer']){
 const identity=m=>m.entities[m.events[0].arguments.find(a=>a.role===role).entity].identity;
 assert.deepEqual(identity(forward.meaning),identity(passive.meaning));
}
// Standalone lexicon rendering also recovers the exact nested felt foundation.
let standalone=0;
for(const word of ['afraid','fearful'])for(const state of [0,1,2])for(const text of [`Nora is ${word}.`,`Nora is not ${word}.`,`Is Nora ${word}?`,`Nora was ${word} yesterday.`]){
 const result=await composeNamedSentence(text+' ['+state+']',{authority:a});
 const midi=midiFromFormal(result.formal),meaning=decodeFeltConditionMidi(midi,a.atoms);
 assert.equal(meaning.predicate,'felt_fear');assert.equal(meaning.runtime_state,state);assert.deepEqual(meaning.convention_codes,[92,11]);
 assert.equal(meaning.meaning.quality,'fear_oriented_toward_perceived_threat');assert.equal(meaning.meaning.damage_asserted,false);
 assert.equal(meaning.speech_act,text.startsWith('Is ')?'question':'assertion');
 assert.deepEqual(meaning.scopes,text.includes('not ')?[{operator:'negation'}]:text.includes('yesterday')?[{operator:'time',relation:'previous_day'}]:[]);
 assert.deepEqual(decodeFeltConditionMidi(expandChordMidi(compactChordMidi(midi,a.atoms),a.atoms),a.atoms),meaning);standalone++;
}
// Unsupported complements and participant sets are not dropped to force a score.
for(const text of ['Nora is afraid of the storm.','Nora is afraid to leave.','Nora is afraid that Mira left.','Nora is very afraid.','Nora fears Mira.',
 'Nora was frightened.','Nora is scared.','Nora frightens herself.','Nora scares Mira away.','Nora frightens Mira or Eli.','Every worker frightens a child.',
 'Nora frighten Mira.','We frightens Mira.','Nora is frightening.','Nora frightens the glimmerwise child.']){
 assert(!storyReading(text,a)?.events,text);assert.equal(await scoreSongText(text,a,load),null,text);
}
// Each nested binding must match its outer sentence role. Change real MIDI notes
// to another valid participant; a valid frame is not enough to pass decoding.
const observed=decodeStrictMusicMidi(forward.midi,a.atoms,{allowDraftInformationPassage:true});
const digits=observed.tokens.filter(t=>/^digit_[01]$/.test(t.marker||''));
assert.deepEqual(digits.map(t=>t.marker),['digit_0','digit_1','digit_0','digit_1']);
const timeline=notesFromMidi(forward.midi),inside=(n,t)=>n.start_tick>=t.start_tick&&n.end_tick<=t.end_tick;
for(const target of digits){
 const source=digits.find(d=>d.marker!==target.marker),pitches=timeline.notes.filter(n=>inside(n,source)).map(n=>n.midi);let i=0;
 const notes=timeline.notes.map(n=>inside(n,target)?{...n,midi:pitches[i++]}:n);assert.equal(i,pitches.length);
 const corrupted=midiFromNoteTimeline(notes,timeline.division,timeline.tempos[0].value);
 decodeStrictMusicMidi(corrupted,a.atoms,{allowDraftInformationPassage:true});
 assert.throws(()=>decodeStoryMidi(corrupted,a.atoms),/Invalid|Unsupported|malformed/);
}
console.log(`PASS ${pairs} fear/causal-fear story melody/chord pairs and ${standalone} standalone pairs; roles, attachments, scope, requirements, neutral references, quantity and runtime0/1/2; four conflicting performed bindings rejected.`);
