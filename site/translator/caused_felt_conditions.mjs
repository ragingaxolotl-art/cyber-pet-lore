import {CAUSED_FEAR} from './fear_conditions.mjs?v=fear-conditions-1';
import {CAUSED_ANGER} from './anger_conditions.mjs?v=anger-conditions-1';

// A causal convention admits only its exact nested feeling and bound roles.
export const CAUSED_FELT_CONDITIONS = [
  {...CAUSED_FEAR, feelingKey:'felt_fear'},
  {...CAUSED_ANGER, feelingKey:'felt_anger'}
];
export const causedFeelingById = new Map(CAUSED_FELT_CONDITIONS.map(value=>[value.predicate,value]));
export const causedFeelingByCode = new Map(CAUSED_FELT_CONDITIONS.map(value=>[value.code,value]));
