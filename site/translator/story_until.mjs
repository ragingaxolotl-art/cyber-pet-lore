// An interval up to a completed endpoint; nothing is asserted after it.
export const untilIntervalPredicates=new Set([
  'CMP:ec3a1fad0ed828279e948372', // stay/remain in a state
  'CMP:cac584a394535e4912c75b5a', // keep a state
  'CMP:e17374fbc08546afa196b2cd'  // wait
]);
export const untilEndpointPredicates=new Set([
  'MOV:110', // completed target arrival
  'MOV:100', // completed source departure, not active MOV:101
  'MIN:110', // completed target-model revision/finding
  'CMP:ec01f9b5c6eb3c5483bc3b72', // completed discovery of a particular target
  'CMP:0b0461b1975240868e0bed8d', // caused opening
  'CMP:9a954f78879ed70ce262bdc5', // transition into closure
  'CMP:3019a12938289fa9f3a23237', // caused closure
  'CMP:58cfa479709294b9809be1b7', // completed stored saving
  'CMP:9ea919967152aa85bc1c7169'  // completed stored copying
]);
export function validBoundedUntil({events,relations,act}){
  if(act!=='assertion'||events.length!==2||relations.length!==1)return false;
  const relation=relations[0];
  if(relation.kind!=='until'||Object.keys(relation).sort().join('/')!=='events/kind'||
    !Array.isArray(relation.events)||relation.events.length!==2||relation.events[0]!==0||relation.events[1]!==1)return false;
  const [interval,endpoint]=events;
  if(!untilIntervalPredicates.has(interval.predicate)||!untilEndpointPredicates.has(endpoint.predicate)||Object.hasOwn(endpoint,'condition'))return false;
  if(interval.predicate==='CMP:e17374fbc08546afa196b2cd'?Object.hasOwn(interval,'condition'):!interval.condition)return false;
  return events.every(e=>e.scopes.length===1&&e.scopes[0]==='time_before_speech'&&e.quantifier===null&&
    e.negated_quantifier===false&&e.arguments.every(a=>!a.coordination&&!a.alternatives));
}
export const boundedUntilGuidance='This until construction needs a maintained or continuing state, or waiting, followed by a completed past event. Both clauses must be positive and in past time. Other endpoint, scope and linking meanings have not been scored.';
