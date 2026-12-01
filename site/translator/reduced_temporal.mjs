// An explicitly selected shared-subject reading reuses two existing past events.
// It does not invent an event participant or infer an unrealized action occurred.
export function reducedTemporalClause(tokens,link,previous,shapes,act){
  if(!['before','after'].includes(link)||!previous||act!=='assertion'||previous.q||
      !previous.readings.every(r=>r.scopes.length===1&&r.scopes[0]==='time_before_speech'))return null;
  if(!tokens.length||tokens[0]!==tokens[0].toLowerCase())return null;
  const matches=shapes.filter(row=>row[5]&&row[5].split(' ').every((word,i)=>tokens[i]===word));
  if(!matches.length||new Set(matches.map(row=>row[0])).size!==1)return null;
  const length=matches[0][5].split(' ').length;
  // Use the reviewed past form itself: some predicates distinguish completed
  // past forms from an auxiliary plus the active process form.
  return {tokens:[...matches[0][2].split(' '),...tokens.slice(length)],subject:previous.subject,
    link,wording:link+' '+tokens.join(' '),matches,forms:[...new Set(matches.flatMap(row=>[row[0],row[1],row[2],row[5]]))]};
}

export function reducedTemporalMeaning(clause,index,answer){
  if(!clause.reducedTemporal)return null;
  // In this bounded past assertion, after places the completed earlier event
  // before an already-past event. Before does not establish that it occurred.
  if(clause.reducedTemporal.link==='after')return null;
  if(answer==='past_shared')return null;
  if(answer==='other')return {unsupported:true,reason:'This reading needs a different participant or time, or leaves the second action unrealized. That construction is not supported yet.'};
  const subject=({i:'me',we:'us',they:'them',he:'him',she:'her',you:'you',it:'it'})[clause.subject.pronoun?.toLowerCase()]||
    clause.subject.text.replace(/^(The|This|That|A|An)\b/,word=>word.toLowerCase());
  return {question:{key:'temporalClause'+index,
    prompt:'Does “'+clause.reducedTemporal.wording+'” describe a second past action by '+subject+'?',
    options:[{value:'past_shared',label:'Yes, both are past actions by '+subject},{value:'other',label:'Another meaning'}]}};
}
