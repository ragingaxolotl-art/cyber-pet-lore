import assert from 'node:assert/strict';
import fs from 'node:fs';
import crypto from 'node:crypto';
import {composeNamedSentence,parseNamedSentence,composeSentenceConjunction,composeSentenceSequence,composeSentenceConditional,composeSentenceDisjunction,needsSentenceComposition} from '../site/translator/sentences.mjs';
import {midiFromFormal} from '../site/translator/engine.mjs';
import {decodePropertyComparisonMidi} from '../site/translator/property_comparison_decoder.mjs';
import {decodeSupportedMeaningMidi} from '../site/translator/semantic_music_dispatch.mjs';
import {decodePropertyComparisonGroupMidi} from '../site/translator/property_comparison_group_decoder.mjs';
import {compactChordMidi,expandChordMidi} from '../site/translator/compact_chords.mjs';
import {decodeStrictMusicMidi} from '../site/translator/strict_music_decoder.mjs';
import {notesFromMidi,midiFromNoteTimeline} from '../site/translator/performance_codec.mjs';
import {readSongLine} from '../site/translator/song_readback.mjs';
const authority=JSON.parse(fs.readFileSync(new URL('../site/translator/data/index.json',import.meta.url)));
const load=async id=>({...JSON.parse(fs.readFileSync(new URL('../site/translator/'+authority.resolution_files[id],import.meta.url))).variants['assertion:1'],authority});
const hash=bytes=>crypto.createHash('sha256').update(bytes).digest('hex');
const legacy=JSON.parse(fs.readFileSync(new URL('./width_comparison_legacy_2026_12_01.json',import.meta.url)));
assert.equal(legacy.cases.length,36);
for(const row of legacy.cases){
 const result=await composeNamedSentence(row.text,await load(parseNamedSentence(row.text).predicate),row.options),bytes=midiFromFormal(result.formal),chords=compactChordMidi(bytes,authority.atoms);
 assert.equal(hash(bytes),row.melody_sha256);assert.equal(hash(chords),row.chords_sha256);
 assert.deepEqual(decodeSupportedMeaningMidi(bytes,authority.atoms),row.meaning);
 assert.deepEqual(decodeSupportedMeaningMidi(expandChordMidi(chords,authority.atoms),authority.atoms),row.meaning);
}
const forms=[['wider','physical_width','greater_than','width_comparison'],['narrower','physical_width','less_than','width_comparison']];
const neg={operator:'negation'},past={operator:'time',relation:'before_speech'},future={operator:'time',relation:'after_speech'},possible={operator:'modality',mode:'possible'};
let singles=0,groups=0;const examples={};
for(const [word,dimension,relation,interpretation] of forms)for(const state of [0,1,2]){
 for(const [input,scopes,act='assertion',reversed=false] of [
  [`The cup is ${word} than the plate.`,[]],
  [`The plate is ${word} than the cup.`,[],'assertion',true],
  [`The cup is not ${word} than the plate.`,[neg]],
  [`The cup isn't ${word} than the plate.`,[neg]],
  [`The cup was ${word} than the plate.`,[past]],
  [`The cup was not ${word} than the plate.`,[past,neg]],
  [`The cup will be ${word} than the plate.`,[future]],
  [`The cup will not be ${word} than the plate.`,[future,neg]],
  [`Is the cup ${word} than the plate?`,[],'question'],
  [`Was the cup not ${word} than the plate?`,[past,neg],'question'],
  [`It is possible that the cup is ${word} than the plate.`,[possible]],
  [`It is not possible that the cup is ${word} than the plate.`,[neg,possible]],
  [`It is possible that the cup is not ${word} than the plate.`,[possible,neg]],
  [`It is not the case that the cup was ${word} than the plate.`,[neg,past]],
  [`With 37.5% confidence, it is possible that the cup is ${word} than the plate.`,[{...possible,strength:'0.375'}]]
 ]){
  const text=input+` [${state}]`,parsed=parseNamedSentence(text);assert(parsed,text);
  const template=await load(parsed.predicate);
  await assert.rejects(()=>composeNamedSentence(text,template),e=>e.code===interpretation+'_required');
  const result=await composeNamedSentence(text,template,{interpretation}),midi=midiFromFormal(result.formal);
  const heard=decodeSupportedMeaningMidi(midi,authority.atoms),chords=compactChordMidi(midi,authority.atoms);
  assert.equal(heard.profile,'EZPROPERTYCOMPARE-1');assert.equal(heard.dimension,dimension);assert.equal(heard.relation,relation);
  assert.equal(heard.runtime_state,state);assert.equal(heard.speech_act,act);assert.deepEqual(heard.scopes,scopes,text);
  assert.deepEqual(heard.participants.bearer.phonemes,reversed?['P','L','AE','T']:['K','UH','P']);
  assert.deepEqual(heard.participants.comparison_standard.phonemes,reversed?['K','UH','P']:['P','L','AE','T']);
  assert.equal(heard.participants.bearer.reference_mode,'definite_nominal');
  assert.deepEqual(decodeSupportedMeaningMidi(expandChordMidi(chords,authority.atoms),authority.atoms),heard);
  assert(!result.semantic_ir.nodes.some(n=>n.kind==='measurement'));
  if(state===1)examples[input]={heard,midi,result};singles++;
 }
 for(const [text,roles] of [[`I am ${word} than you.`,['speaker','addressee']],[`You are ${word} than me.`,['addressee','speaker']]]){
  const input=text+` [${state}]`,p=parseNamedSentence(input);assert(p,input);
  const result=await composeNamedSentence(input,await load(p.predicate),{interpretation}),bytes=midiFromFormal(result.formal),heard=decodePropertyComparisonMidi(bytes);
  assert.deepEqual(Object.values(heard.participants).map(p=>p.role),roles);assert.equal(heard.runtime_state,state);
  assert.deepEqual(decodePropertyComparisonMidi(expandChordMidi(compactChordMidi(bytes,authority.atoms),authority.atoms)),heard);singles++;
 }
}
// Logical counterexamples: the negative strict relation includes equality.
const evaluate=(m,a,b)=>m.scopes.some(s=>s.operator==='negation')?!(m.relation==='greater_than'?a>b:a<b):(m.relation==='greater_than'?a>b:a<b);
assert.equal(evaluate(examples['The cup is not wider than the plate.'].heard,10,10),true);
assert.equal(evaluate(examples['The cup is narrower than the plate.'].heard,10,10),false);
assert.notDeepEqual(examples['It is not possible that the cup is wider than the plate.'].heard.scopes,examples['It is possible that the cup is not wider than the plate.'].heard.scopes);
for(const text of ['The cup is much wider than the plate.','The cup is wider.','The cup is wider than the plate by two millimeters.','The cup was narrower than the plate yesterday.']){
 assert.equal(parseNamedSentence(text),null,text);assert(needsSentenceComposition(text),text);
}
for(const state of [0,1,2])for(const [operator,compose,join] of [
 ['all_of',composeSentenceConjunction,(a,b)=>a+' and '+b+'.'],
 ['sequence',composeSentenceSequence,(a,b)=>a+', then '+b+'.'],
 ['conditional',composeSentenceConditional,(a,b)=>'If '+a+', then '+b+'.'],
 ['any_of',(t,l,c)=>composeSentenceDisjunction(t,l,c,{disjunction:'any_of'}),(a,b)=>a+' or '+b+'.'],
 ['exactly_one',(t,l,c)=>composeSentenceDisjunction(t,l,c,{disjunction:'exactly_one'}),(a,b)=>a+' or '+b+'.']
]){
 const text=join(`The cup was not wider than the plate [${state}]`,`Nora is conscious [${(state+1)%3}]`);
 const result=await compose(text,load,[{interpretation:'width_comparison'},{}]),midi=midiFromFormal(result.formal);
 const m=decodeSupportedMeaningMidi(midi,authority.atoms);
 assert.equal(m.profile,'EZPROPERTYCOMPARE-GROUP-1');assert.equal(m.operator,operator);assert.equal(m.members.length,2);
 assert.equal(m.members[0].dimension,'physical_width');assert.equal(m.members[0].relation,'greater_than');assert.deepEqual(m.members[0].scopes,[past,neg]);
 assert.equal(m.members[1].predicate,'LIF:011');assert.deepEqual(m.members[1].bearer.phonemes,['N','AO','R','AE']);
 assert.deepEqual(m.members.map(p=>p.runtime_state),[state,(state+1)%3]);assert(!m.members.some(p=>'speech_act' in p));
 assert.deepEqual(decodeSupportedMeaningMidi(expandChordMidi(compactChordMidi(midi,authority.atoms),authority.atoms),authority.atoms),m);groups++;
 if(state===1&&operator==='sequence')examples.sequence={result,midi,heard:m};
 if(state===1&&operator==='all_of')examples.union={result,midi,heard:m};
}
const mixed=await composeSentenceConjunction('The cup is wider than the plate and the gate is wide.',load,[{interpretation:'width_comparison'},{interpretation:'width_standard',standard:{kind:'contextual',dimension:'physical_width'}}]);
const mixedMeaning=decodeSupportedMeaningMidi(midiFromFormal(mixed.formal),authority.atoms);
assert.equal(mixedMeaning.members[0].dimension,'physical_width');assert.equal(mixedMeaning.members[1].standard.norm,'wide');groups++;
const two=await composeSentenceConjunction('The cup is wider than the plate and the plate is narrower than the cup.',load,[{interpretation:'width_comparison'},{interpretation:'width_comparison'}]);
assert.deepEqual(decodeSupportedMeaningMidi(midiFromFormal(two.formal),authority.atoms).members.map(m=>m.dimension),['physical_width','physical_width']);groups++;
const outer=structuredClone(two.formal),center=outer.semantic_ir.edges.find(e=>e.type==='centers'&&e.to===outer.semantic_ir.root_clause),inside=center.from;
outer.semantic_ir.nodes.push({node_id:'outer_negation',kind:'scope_operator',operator:'negation'});center.from='outer_negation';outer.semantic_ir.edges.push({edge_id:'outer_scope',type:'scopes',from:inside,to:'outer_negation'});
const outerMeaning=decodePropertyComparisonGroupMidi(midiFromFormal(outer),authority.atoms);
assert.deepEqual(outerMeaning.scopes,[neg]);assert(outerMeaning.members.every(m=>m.scopes.length===0));
const timeline=notesFromMidi(examples.sequence.midi),observed=decodeStrictMusicMidi(examples.sequence.midi,authority.atoms),boundary=observed.tokens.find(t=>t.boundary_after_beats===1);
const withoutBoundary=timeline.notes.map(n=>n.start_tick>boundary.end_tick?{...n,start_tick:n.start_tick-timeline.division/2,end_tick:n.end_tick-timeline.division/2}:n);
assert.throws(()=>decodeSupportedMeaningMidi(midiFromNoteTimeline(withoutBoundary,timeline.division,timeline.tempos[0].value),authority.atoms));
const union=notesFromMidi(examples.union.midi),separator=decodeStrictMusicMidi(examples.union.midi,authority.atoms).tokens.find(t=>t.marker==='coord_member');
const delta=separator.end_tick-separator.start_tick+union.division/2;
const withoutSeparator=union.notes.filter(n=>n.start_tick<separator.start_tick||n.end_tick>separator.end_tick).map(n=>n.start_tick>separator.end_tick?{...n,start_tick:n.start_tick-delta,end_tick:n.end_tick-delta}:n);
assert.throws(()=>decodeSupportedMeaningMidi(midiFromNoteTimeline(withoutSeparator,union.division,union.tempos[0].value),authority.atoms));
const question=notesFromMidi(examples.union.midi);question.notes.at(-1).midi+=2;
const asked=decodeSupportedMeaningMidi(midiFromNoteTimeline(question.notes,question.division,question.tempos[0].value),authority.atoms);
assert.equal(asked.speech_act,'question');assert(!asked.members.some(m=>'speech_act' in m));
const readback=await readSongLine(compactChordMidi(examples.sequence.midi,authority.atoms),authority.atoms,[],true);
assert.match(readback.summary,/temporal order/);assert.match(readback.summary,/Clause 1 content/);assert.match(readback.summary,/physical width/);assert.match(readback.summary,/does not hold/);
const singleReadback=await readSongLine(examples['The cup is not wider than the plate.'].midi,authority.atoms,[],false);
assert.match(singleReadback.summary,/physical width/);assert.match(singleReadback.summary,/comparison participant/);assert.match(singleReadback.summary,/does not hold/);
// A different well-formed root is still not a material comparison head.
const sample=examples['The cup is wider than the plate.'],source=notesFromMidi(sample.midi);
const head=decodeStrictMusicMidi(sample.midi,authority.atoms).tokens.find(t=>t.kind==='root');
const otherMidi=midiFromFormal((await load('DAT:000')).formal),other=notesFromMidi(otherMidi),otherRoot=decodeStrictMusicMidi(otherMidi,authority.atoms).tokens.find(t=>t.kind==='root');
const replacement=other.notes.filter(n=>n.start_tick>=otherRoot.start_tick&&n.end_tick<=otherRoot.end_tick).map(n=>({...n,start_tick:n.start_tick-otherRoot.start_tick+head.start_tick,end_tick:n.end_tick-otherRoot.start_tick+head.start_tick}));
const lengthDelta=replacement.at(-1).end_tick-head.end_tick;
const wrongHead=source.notes.filter(n=>n.start_tick<head.start_tick||n.end_tick>head.end_tick).map(n=>n.start_tick>head.end_tick?{...n,start_tick:n.start_tick+lengthDelta,end_tick:n.end_tick+lengthDelta}:n).concat(replacement).sort((a,b)=>a.start_tick-b.start_tick);
const wrongBytes=midiFromNoteTimeline(wrongHead,source.division,source.tempos[0].value);
assert(decodeStrictMusicMidi(wrongBytes,authority.atoms).tokens.some(t=>t.root_id==='DAT:000'));
assert.throws(()=>decodeSupportedMeaningMidi(wrongBytes,authority.atoms));
const explicit=[];
for(const [word,relation] of [
 ['a greater physical width than','greater_than'],['a smaller physical width than','less_than'],
 ['the same physical width as','equal'],['at least as much physical width as','at_least'],
 ['at most as much physical width as','at_most'],['a different physical width from','not_equal']
])for(const state of [0,1,2]){
 const text='The cup has '+word+' the plate. ['+state+']',parsed=parseNamedSentence(text);
 const result=await composeNamedSentence(text,await load(parsed.predicate)),midi=midiFromFormal(result.formal),heard=decodePropertyComparisonMidi(midi);
 assert.equal(heard.dimension,'physical_width');assert.equal(heard.relation,relation);assert.equal(heard.runtime_state,state);
 assert.deepEqual(decodePropertyComparisonMidi(expandChordMidi(compactChordMidi(midi,authority.atoms),authority.atoms)),heard);
 assert(!result.semantic_ir.nodes.some(n=>n.kind==='measurement'));explicit.push({result,midi,heard});
}
assert.equal(new Set(explicit.map(e=>hash(e.midi))).size,18);
for(const text of ['The gate is widest.','The gate is wider than.','The wider gate is closed.','Exactly three gates have a greater physical width than the hatch.'])
 assert.equal(parseNamedSentence(text),null,text);
// Keep the two dimension boundaries consistent. Valid changes of both frames
// recover a different dimension; a one-sided change is rejected.
const widthSample=examples['The cup is wider than the plate.'],widthNotes=notesFromMidi(widthSample.midi);
const frames=decodeStrictMusicMidi(widthSample.midi,authority.atoms).tokens.filter(t=>/^property_physical_width_/.test(t.marker||''));
function dimensionMutation(changeBoth){
 const notes=widthNotes.notes.map(n=>({...n}));
 for(const frame of frames.slice(0,changeBoth?2:1)){
  const inside=notes.filter(n=>n.start_tick>=frame.start_tick&&n.end_tick<=frame.end_tick);
  assert.equal(inside.length,5);assert.equal(inside[2].midi,64);inside[2].midi=61;
 }
 return midiFromNoteTimeline(notes,widthNotes.division,widthNotes.tempos[0].value);
}
assert.throws(()=>decodeSupportedMeaningMidi(dimensionMutation(false),authority.atoms));
assert.equal(decodeSupportedMeaningMidi(dimensionMutation(true),authority.atoms).dimension,'mass');
console.log(`PASS ${singles} width comparison pairs plus 18 explicit relation pairs, ${groups} grouped pairs, 36 frozen earlier performances, independent directions/roles/scopes/runtime recovery, equality counterexample, framed group corruption and song readback.`);
