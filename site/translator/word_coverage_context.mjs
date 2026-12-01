import {properties,isMaterialTarget,isPhysicalContainer,physicalActionLabels} from './story_qualities.mjs?v=anger-conditions-1';
// Some compounds have multiword English names. Their component words alone can
// suggest unrelated predicates (for example "used" inside "open for use").
import {storyWords} from './story_words.mjs?v=information-storage-1';
import {mentionsOpeningPassage} from './passage_nouns.mjs';
const phraseHeads=new Map(storyWords.filter(w=>w.word.includes(' ')).map(w=>[w.id,w.word]));
const ids=new Map(storyWords.map(w=>[w.word,w.id]));
const opening=ids.get('open');
const physicalVerbs=new Set(Object.keys(physicalActionLabels).map(w=>ids.get(w)));
const contentProperties=new Set(['empty','full'].map(w=>ids.get(w)));
function hasState(words,maintained){
  const verb=maintained?/^(?:keep|keeps|kept|keeping|maintains?|maintained|maintaining)$/:/^(?:stays?|stayed|staying|remains?|remained|remaining)$/;
  return words.some((w,i)=>{
    if(!verb.test(w))return false;
    if(!maintained)return properties.has(words[i+1]);
    // An adjective before the noun (as in “keep the open file”) is not the result state.
    return words.some((quality,j)=>j>i+1 && properties.has(quality) &&
      (j===words.length-1||['and','before','after','if','now','again','for'].includes(words[j+1])));
  });
}
const entryCache=new WeakMap();
// Word-level recommendations respect this occurrence's adjective context.
// An available state leads its older broad gap; a verb alone cannot fill it.
function adjectiveContextAt(words,index){
  const determiners=new Set(['a','an','the','this','that','these','those','my','your','their']);
  const copulas=new Set(['am','is','are','was','were','be','feel','feels','felt','seem','seems']);
  let previous=index-1;
  while(previous>=0&&['not','very','really','too'].includes(words[previous]))previous--;
  const predicative=copulas.has(words[previous])&&words[index+1]!=='by';
  const middle=words.slice(1,index),question=['am','is','are','was','were'].includes(words[0])&&words[index+1]!=='by'&&
    (middle.length===1||middle.length===2&&determiners.has(middle[0])||middle.length===3&&determiners.has(middle[0])&&properties.has(middle[1]));
  const attribute=determiners.has(words[index-1])&&words[index+1]&&
    !['by','and','or','is','are','was','were','has','have','had','will','might','can','to','of','for','with','the','a','an'].includes(words[index+1]);
  return predicative||question||attribute;
}
export function adjectiveMeaningAt(words,index,matches){
  if(!adjectiveContextAt(words,index))return null;
  const defined=matches.find(m=>['atom','compound'].includes(m.route)&&
    (m.part_of_speech==='adjective'||m.target_id===properties.get(words[index])));
  return defined||matches.find(m=>m.route==='gap'&&m.part_of_speech==='adjective')||null;
}
export function adjectiveGapAt(words,index,matches){
  const meaning=adjectiveMeaningAt(words,index,matches);
  return meaning?.route==='gap'?meaning:null;
}
function phraseForms(senses){
  if(entryCache.has(senses))return entryCache.get(senses);
  const byId=new Map();
  for(const s of senses){
    if(phraseHeads.get(s.target_id)!==s.lemma)continue;
    const forms=byId.get(s.target_id)||new Set();
    for(const f of [s.lemma,...s.surface_forms||[]])forms.add(f.toLowerCase());
    byId.set(s.target_id,forms);
  }
  entryCache.set(senses,byId);return byId;
}
export function contextsForWords(input,senses){
  const words=input.split(' '),padded=' '+input+' ',forms=phraseForms(senses);
  const allowedPhrases=new Set([...forms].filter(([,values])=>[...values].some(f=>padded.includes(' '+f+' '))).map(([id])=>id));
  const physical=mentionsOpeningPassage(words);
  const hasPhysicalObject=words.some(w=>isMaterialTarget(w));
  const hasContainer=words.some(w=>isPhysicalContainer(w));
  const continuing=hasState(words,false),maintaining=hasState(words,true);
  return sense=>{
    if(!sense.target_id||input===sense.lemma.toLowerCase())return true;
    if(sense.target_id===opening&&!physical)return false;
    if(sense.target_id===ids.get('stay')&&!continuing || sense.target_id===ids.get('keep')&&!maintaining)return false;
    if(physicalVerbs.has(sense.target_id)&&!hasPhysicalObject)return false;
    if(contentProperties.has(sense.target_id)&&!hasContainer)return false;
    return !forms.has(sense.target_id)||allowedPhrases.has(sense.target_id);
  };
}
