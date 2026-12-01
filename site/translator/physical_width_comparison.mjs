// The existing material-comparison operator receives a distinct width axis.
// A comparative width is not a contextual wide/narrow threshold judgment.
const relations=Object.freeze({
 'a greater physical width than':'greater_than',
 'a smaller physical width than':'less_than',
 'the same physical width as':'equal',
 'at least as much physical width as':'at_least',
 'at most as much physical width as':'at_most',
 'a different physical width from':'not_equal'
});
export function parseWidthComparison(input,participant,parseNominal){
 const match=String(input).trim().match(new RegExp(`^${participant} (?:has|have) (${Object.keys(relations).join('|')}) ${participant}[.]?$`));
 if(!match||[match[1],match[3]].some(text=>{const noun=parseNominal(text);return noun?.quantifier||noun?.mode==='nominal_class';}))return null;
 return {actor:match[1].replaceAll('"',''),actorText:match[1],target:match[3].replaceAll('"',''),targetText:match[3],
  role:'bearer',targetRole:'comparison_standard',predicate:match[1]==='I'?'MAT:000':'MAT:010',
  key:'width_pair_comparison',construction:'width_pair_comparison',scopes:[{operator:'comparison',dimension:'physical_width',relation:relations[match[2]]}],
  semanticNote:'Compares physical widths along the contextually relevant width axes and cross-sections. No numeric width, numerical difference, length, area, volume, contextual wide/narrow threshold or figurative breadth is asserted.'};
}
