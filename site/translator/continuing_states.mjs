// Copular "still" can reuse the approved continuation-of-state compound.
// Keep its position explicit: "still might be" scopes over the possibility,
// whereas the admitted reading of "might still be" scopes over continuation.
// Negative continuation needs its own state scope and is not erased here.
export function continuingStateVerb(verb){
 if(typeof verb!=='string')return null;
 const text=verb.toLowerCase().trim().replace(/\s+/g,' ');
 const copula=/^(?:am|is|are|was|were) still$/;
 const modal=/^(?:(?:will|can|may|might|must)|(?:needs?|needed) to|(?:have|has|had) to|(?:do|does|did|will|might) (?:need|have) to) still be$/;
 return copula.test(text)||modal.test(text)?text.replace(/\bstill\b\s*/,'').trim():null;
}

export function continuingStateMeaning(reading,index,answer){
 if(!reading.continuingState)return null;
 if(answer==='continued')return null;
 if(answer==='other')return {unsupported:true,
  reason:'This use of “still” has another intended meaning. It remains unresolved; a continuing state has not been substituted.'};
 return {question:{key:'continuation'+index,prompt:'What does “still” mean here?',options:[
  {value:'continued',label:'The same state continues'},
  {value:'other',label:'Another meaning'}]}};
}
