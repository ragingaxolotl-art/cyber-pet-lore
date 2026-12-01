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
const anger='CMP:cb08e472d5553618f3c93a4b',caused='CMP:51775eb8e0e1b2d768d7820d',stay='CMP:ec3a1fad0ed828279e948372';
const closed='CMP:82a697e83c845e4a7b38b53e',tired='CMP:3c13b9c619d95f1c40ea5da5';
const hash=b=>createHash('sha256').update(b).digest('hex');
const load=id=>a.compound_plans[id]?.required_roles.length?{authority:a}:JSON.parse(fs.readFileSync(new URL('../site/translator/'+a.resolution_files[id],import.meta.url))).variants['assertion:1'];
const legacy=JSON.parse(fs.readFileSync(new URL('./anger_legacy_2026_12_01.json',import.meta.url)));
assert.equal(legacy.cases.length,72);
for(const row of legacy.cases){
 const {midi}=await scoreStory(storyReading(row.text,a,{answers:row.answers}),a);
 assert.equal(hash(midi),row.melody_sha256,row.text);
 assert.equal(hash(compactChordMidi(midi,a.atoms)),row.chords_sha256,row.text);
 assert.deepEqual(decodeStoryMidi(midi,a.atoms),row.meaning,row.text);
}
let pairs=0;
async function hear(text,{predicate=caused,state=1,scopes=[],roles=predicate===anger?['experiencer']:['cause','experiencer'],entities=roles.map((_,i)=>i),properties=roles.map(()=>[]),answers={},act='assertion',q=null,negative=false,condition}={}){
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
 ['The closed hatch angered Nora.',{scopes:['time_before_speech'],properties:[[closed],[]]}],
 ['Nora angers Mira.'],['Mira angers Nora.'],['We anger Mira.'],
 ['The angry child angers Nora.',{properties:[[anger],[]]}],
 ['Nora angers the angry child.',{properties:[[],[anger]]}],
 ['Nora did not anger Mira.',{scopes:['time_before_speech','negation']}],
 ['Nora is angering Mira.',{scopes:['aspect_ongoing']}],
 ['Nora was not angering Mira.',{scopes:['time_before_speech','negation','aspect_ongoing']}],
 ['Nora might not anger Mira.',{scopes:['modality_possible','negation']}],
 ['Nora cannot anger Mira.',{scopes:['negation','ability']}],
 ['Nora will anger Mira.',{scopes:['time_after_speech']}],
 ['Does Nora anger Mira?',{act:'question'}],
 ['Did Mira not anger Nora?',{act:'question',scopes:['time_before_speech','negation']}],
 ['Do not anger the child.',{act:'command',scopes:['negation']}],
 ['Nora was angered by Mira.',{entities:[1,0],scopes:['time_before_speech']}],
 ['The child might be angered by Nora.',{entities:[1,0],scopes:['modality_possible']}],
 ['The child is being angered by Nora.',{entities:[1,0],scopes:['aspect_ongoing']}],
 ['Nora must not anger Mira.',{answers:{requirement0:'obligated'},scopes:['modality_obligated','negation']}],
 ['Nora does not have to anger Mira.',{answers:{requirement0:'necessary'},scopes:['negation','modality_necessary']}],
 ['The hatch might anger the child tomorrow.',{answers:{timeScope0:'event'},scopes:['modality_possible','time_next_day']}],
 ['The hatch might anger the child tomorrow.',{answers:{timeScope0:'claim'},scopes:['time_next_day','modality_possible']}],
 ['Every worker angers Nora.',{q:'all'}],['No worker angers Nora.',{q:'none'}],['Not every worker angers Nora.',{q:'all',negative:true}]
];
const stateCases=[
 ['Nora is angry.'],['The child is angry.'],['I am not angry.',{scopes:['negation']}],
 ['We were angry.',{scopes:['time_before_speech']}],['Nora might not be angry.',{scopes:['modality_possible','negation']}],
 ['Is the child angry?',{act:'question'}],['Nora needs to be angry.',{scopes:['modality_necessary']}],
 ['Nora must not be angry.',{answers:{requirement0:'obligated'},scopes:['modality_obligated','negation']}],
 ['Nora does not have to be angry.',{answers:{requirement0:'necessary'},scopes:['negation','modality_necessary']}],
 ['Every child is angry.',{q:'all'}],['No child is angry.',{q:'none'}],['Not every worker is angry.',{q:'all',negative:true}],
 ['The tired child is angry.',{properties:[[tired]]}]
];
for(const state of [0,1,2]){
 for(const [text,options={}] of causalCases)await hear(text,{state,...options});
 for(const [text,options={}] of stateCases)await hear(text,{state,predicate:anger,...options});
 await hear('Nora is still angry.',{state,predicate:stay,roles:['bearer'],condition:anger,answers:{continuation0:'continued'}});
 const group=await hear('Every child does not anger Nora.',{state,q:'all',answers:{quantityScope0:'each'},scopes:['negation']});
 assert.equal(group.meaning.entities[0].identity.reference_mode,'nominal_class');
 await hear('Every child does not anger Nora.',{state,q:'all',negative:true,answers:{quantityScope0:'not_all'}});
 const paragraph=await hear('Nora is angry. They anger Mira.',{state,predicate:anger});
 assert.deepEqual(paragraph.meaning.events[1],{predicate:caused,arguments:[{role:'cause',entity:0,properties:[]},{role:'experiencer',entity:1,properties:[]}],scopes:[],quantifier:null,negated_quantifier:false});
 const conditional=await hear('If Nora is angry, Mira angers Eli.',{state,predicate:anger});
 assert.deepEqual(conditional.meaning.relations,[{kind:'condition',events:[0,1]}]);
 assert.deepEqual(conditional.meaning.events[1].arguments.map(a=>[a.role,a.entity]),[['cause',1],['experiencer',2]]);
 const command=await hear('Do not anger the child.',{state,act:'command',scopes:['negation']});
 assert.deepEqual(command.meaning.entities[0].identity,{kind:'deictic',role:'addressee'});
}
const forward=await hear('Nora angered Mira.',{scopes:['time_before_speech']}),reverse=await hear('Mira angered Nora.',{scopes:['time_before_speech']});
assert.notEqual(hash(forward.midi),hash(reverse.midi));
assert.deepEqual(forward.meaning.entities.map(e=>e.identity),reverse.meaning.entities.map(e=>e.identity).reverse());
const passive=await hear('Mira was angered by Nora.',{scopes:['time_before_speech'],entities:[1,0]});
for(const role of ['cause','experiencer']){
 const identity=m=>m.entities[m.events[0].arguments.find(a=>a.role===role).entity].identity;
 assert.deepEqual(identity(forward.meaning),identity(passive.meaning));
}
// Standalone lexicon rendering also recovers the exact nested felt foundation.
let standalone=0;
for(const word of ['angry'])for(const state of [0,1,2])for(const text of [`Nora is ${word}.`,`Nora is not ${word}.`,`Is Nora ${word}?`,`Nora was ${word} yesterday.`]){
 const result=await composeNamedSentence(text+' ['+state+']',{authority:a});
 const midi=midiFromFormal(result.formal),meaning=decodeFeltConditionMidi(midi,a.atoms);
 assert.equal(meaning.predicate,'felt_anger');assert.equal(meaning.runtime_state,state);assert.deepEqual(meaning.convention_codes,[94,11]);
 assert.equal(meaning.meaning.quality,'anger_toward_perceived_offense_frustration_or_obstruction');assert.equal(meaning.meaning.damage_asserted,false);
 assert.equal(meaning.speech_act,text.startsWith('Is ')?'question':'assertion');
 assert.deepEqual(meaning.scopes,text.includes('not ')?[{operator:'negation'}]:text.includes('yesterday')?[{operator:'time',relation:'previous_day'}]:[]);
 assert.deepEqual(decodeFeltConditionMidi(expandChordMidi(compactChordMidi(midi,a.atoms),a.atoms),a.atoms),meaning);standalone++;
}
// Unsupported complements and participant sets are not dropped to force a score.
for(const text of ['Nora is angry at the storm.','Nora is angry to leave.','Nora is angry that Mira left.','Nora is very angry.','Nora is angry at Mira.',
 'Nora was angered.','Nora is angered.','Nora angers herself.','Nora angers Mira away.','Nora angers Mira or Eli.','Every worker angers a child.',
 'Nora anger Mira.','We angers Mira.','Nora is angering.','Nora angers the glimmerwise child.']){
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
// Both conventions have valid frames. Their nested meanings must still agree.
const fearScore=await scoreStory(storyReading('Nora frightened Mira.',a),a);
const fearObserved=decodeStrictMusicMidi(fearScore.midi,a.atoms,{allowDraftInformationPassage:true});
const fearNotes=notesFromMidi(fearScore.midi);
function changeFeelingFrames(codes){
 const notes=timeline.notes.map(n=>({...n}));
 for(const token of observed.tokens){
  const match=/^convention_(94|95)_(open|close)$/.exec(token.marker||'');
  if(!match||!codes.includes(Number(match[1])))continue;
  const replacement=fearObserved.tokens.find(t=>t.marker===`convention_${Number(match[1])-2}_${match[2]}`);
  assert(replacement);
  const target=notes.filter(n=>inside(n,token)),source=fearNotes.notes.filter(n=>inside(n,replacement));
  assert.equal(target.length,11);assert.equal(source.length,target.length);
  for(const [i,note] of target.entries()){
   assert.equal(note.start_tick-token.start_tick,source[i].start_tick-replacement.start_tick);
   assert.equal(note.end_tick-token.start_tick,source[i].end_tick-replacement.start_tick);
   note.midi=source[i].midi;
  }
 }
 return midiFromNoteTimeline(notes,timeline.division,timeline.tempos[0].value);
}
for(const codes of [[94],[95]]){
 const changed=changeFeelingFrames(codes);
 decodeStrictMusicMidi(changed,a.atoms,{allowDraftInformationPassage:true});
 assert.throws(()=>decodeStoryMidi(changed,a.atoms),/Invalid|Unsupported|malformed/);
}
const changed=decodeStoryMidi(changeFeelingFrames([94,95]),a.atoms);
assert.deepEqual(changed,decodeStoryMidi(fearScore.midi,a.atoms));
assert.notEqual(changed.events[0].predicate,forward.meaning.events[0].predicate);
console.log(`PASS ${pairs} anger/causal-anger story melody/chord pairs and ${standalone} standalone pairs; 72 frozen earlier performances exact; four conflicting bindings and two mismatched feeling/cause conventions rejected; valid convention changes recover fear distinctly.`);
