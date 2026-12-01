import {parseNominal} from './nominals.mjs?v=partial-word-flow-1';
const words={zero:'0',one:'1',two:'2',three:'3',four:'4',five:'5',six:'6',seven:'7',eight:'8',nine:'9',ten:'10'};
export function validStoryCardinality(q){
 return q&&typeof q==='object'&&Object.keys(q).sort().join('/')==='kind/value'&&
  ['exact','at_least','at_most'].includes(q.kind)&&typeof q.value==='string'&&/^(?:0|[1-9][0-9]*)$/.test(q.value)&&q.value.length<=1024;
}
// Count members satisfying the predicate. A cardinal noun label alone does not
// establish that binding, and a contextual pair is not "exactly two" members.
export function countedStorySubject(tokens,parseNoun){
 let at=0,outsideNegation=false;
 if(tokens[at]?.toLowerCase()==='not'){outsideNegation=true;at++;}
 const first=tokens[at]?.toLowerCase(),second=tokens[at+1]?.toLowerCase();
 let kind=null,prefix='';
 if(first==='exactly'){kind='exact';prefix='exactly';at++;}
 else if(first==='at'&&['least','most'].includes(second)){kind=second==='least'?'at_least':'at_most';prefix='at '+second;at+=2;}
 if(outsideNegation&&!kind)return null;
 const token=tokens[at]?.toLowerCase(),value=words[token]??(/^[0-9]+$/.test(token||'')?token.replace(/^0+(?=\d)/,''):null);
 if(value===null||value.length>1024)return null;
 const nounStart=at+1,nominal=parseNoun(['the',...tokens.slice(nounStart)],0);
 if(!nominal||nominal.owner||nominal.pronoun||nominal.domain||(!nominal.plural&&value!=='1'))return null;
 if(nominal.qualities.length)return {unsupported:true,reason:'A count of described members needs a restricted group. This description has not been dropped; that counted construction is not supported yet.'};
 const length=nounStart+nominal.length-1;if(length>=tokens.length)return null;
 const normalized=parseNominal((prefix||'exactly')+' '+value+' '+nominal.head),head=normalized?.head||nominal.head;
 return {q:{kind:kind||'exact',value},outsideNegation,ordinaryQuantifier:true,countedStory:true,bareCardinality:!kind,
  subject:{...nominal,head,text:tokens.slice(0,length).join(' '),length,reference:head,referenceKind:'nominal_class',
   plural:true,singularAgreement:!nominal.plural}};
}
export function countedStoryChoice(clause,index,answer){
 if(!clause.countedStory)return {quantifier:clause.q};
 if(!clause.bareCardinality)return {quantifier:clause.q};
 if(answer==='other')return {unsupported:true,reason:'This count needs another relationship or a particular group. No partial count has been scored.'};
 if(['exact','at_least'].includes(answer))return {quantifier:{kind:answer,value:clause.q.value}};
 return {question:{key:'cardinality'+index,prompt:'How should the number in “'+clause.subject.text+'” apply to this statement?',options:[
  {value:'exact',label:'Exactly '+clause.q.value+(clause.q.value==='1'?' member satisfies it':' members satisfy it')},
  {value:'at_least',label:'At least '+clause.q.value+(clause.q.value==='1'?' member satisfies it':' members satisfy it')},
  {value:'other',label:'Another quantity relationship'}]}};
}

