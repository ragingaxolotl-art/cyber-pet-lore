import {parseNominal} from './nominals.mjs?v=partial-word-flow-1';

// The contextual pair is the domain of all, not a count of successful members.
export function contextualPairSubject(tokens,parseNoun){
  let at=0;
  const outsideNegation=tokens[0]?.toLowerCase()==='not';
  if(outsideNegation)at++;
  if(tokens[at]?.toLowerCase()!=='both')return null;
  at++;
  if(tokens[at]?.toLowerCase()==='the')at++;
  const nominal=parseNoun(['the',...tokens.slice(at)],0);
  if(!nominal||nominal.owner||nominal.pronoun||nominal.domain)return null;
  if(!nominal.plural)return {unsupported:true,reason:'Both needs a contextual pair with a plural class name, such as “both workers”. No pair has been invented.'};
  if(nominal.qualities.length)return {unsupported:true,reason:'A description inside this pair needs a restricted group. That description has not been dropped; this construction is not supported yet.'};
  const length=at+nominal.length-1;
  if(length>=tokens.length)return null;
  const head=parseNominal('exactly 2 '+nominal.head)?.head||nominal.head;
  return {q:'all',outsideNegation,ordinaryQuantifier:true,contextualPair:true,
    subject:{...nominal,head,text:tokens.slice(0,length).join(' '),length,reference:head,
      referenceKind:'nominal_class',plural:true,singularAgreement:false,contextualPair:true}};
}

export function validContextualPairBinding({events,relations,act,entityCount,plural,owner,restrictionMode}){
  if(entityCount!==1||!plural||owner!==null||restrictionMode!=='nominal_class'||
      !['assertion','question'].includes(act)||events.length!==1||relations.length)return false;
  const e=events[0],a=e.arguments[0];
  const continuing=e.predicate==='CMP:ec3a1fad0ed828279e948372';
  if(continuing!==!!e.condition||continuing&&a?.role!=='bearer')return false;
  return e.quantifier==='all'&&e.arguments.length===1&&a.entity===0&&
    a.properties.length===0&&!a.alternatives&&!a.coordination;
}
