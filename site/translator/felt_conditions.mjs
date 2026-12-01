// Generated reviewed surface routes; root definitions and sounds are unchanged.
import {ANGER_CONDITIONS} from './anger_conditions.mjs?v=anger-conditions-1';
import {FEAR_CONDITIONS} from './fear_conditions.mjs?v=fear-conditions-1';
const EARLIER_FELT_CONDITIONS = [
  {
    "pattern": "happy",
    "predicate": "CMP:c58b38d03fab27880ac3e1f0",
    "key": "happy_felt_mood",
    "wording": "is happy",
    "role": "experiencer",
    "compoundSlots": {
      "experiencer": [
        "h",
        "h",
        "s-experiencer"
      ]
    },
    "semanticNote": "The experiencer feels happiness: a pleasant emotional mood of gladness or contentment, not merely a pleasant sensory quality or a favorable evaluation. The mood can coexist with other feelings and need not be permanent, intense, externally expressed, or caused by a particular event. This is the felt-state sense of happy, not fortunate, willing, suitable or happy with a specified object."
  },
  {
    "pattern": "hungry",
    "predicate": "CMP:748be1f0ce7ceb2963716292",
    "key": "felt_hunger",
    "wording": "is hungry",
    "role": "experiencer",
    "compoundSlots": {
      "experiencer": [
        "h",
        "h",
        "s-experiencer"
      ]
    },
    "semanticNote": "The same felt bodily replenishment need is hunger: a bodily feeling calling for food or nourishment through eating. The feeling need not prove a measured energy deficit or imminent harm and does not assert eating, appetite for a particular food, permission, or a deliberate plan. Figurative hunger for achievement or information is excluded."
  },
  {
    "pattern": "thirsty",
    "predicate": "CMP:60cd46250d183e3105b7250a",
    "key": "felt_thirst",
    "wording": "is thirsty",
    "role": "experiencer",
    "compoundSlots": {
      "experiencer": [
        "h",
        "h",
        "s-experiencer"
      ]
    },
    "semanticNote": "The same felt bodily replenishment need is thirst: a bodily feeling calling for water intake, ordinarily through drinking. It does not prove a measured water deficit or assert drinking, a chosen beverage, permission, or a deliberate plan. Figurative thirst for power or knowledge is excluded."
  },
  {
    "pattern": "tired",
    "predicate": "CMP:3c13b9c619d95f1c40ea5da5",
    "key": "felt_fatigue",
    "wording": "is tired",
    "role": "experiencer",
    "compoundSlots": {
      "experiencer": [
        "h",
        "s-experiencer"
      ]
    },
    "semanticNote": "The experiencer feels fatigue: a condition of weariness in which sustaining physical or mental effort is felt as taxing or diminished and rest or recovery is called for. This does not entail sleep, dormancy, unconsciousness, objective incapacity, illness, damage or a measured energy deficit. Mere boredom or being tired of a particular object is a separate sense."
  },
  {
    "pattern": "sad",
    "predicate": "CMP:d54499d2989fa97349e8e23d",
    "key": "sad_felt_mood",
    "wording": "is sad",
    "role": "experiencer",
    "compoundSlots": {
      "experiencer": [
        "h",
        "h",
        "s-experiencer"
      ]
    },
    "semanticNote": "The experiencer feels sadness: an unpleasant emotional mood of sorrow or low spirits. This is a felt-state meaning, not a diagnosis, a judgment that an event is unfortunate, or every unpleasant sensation. It does not require a particular loss, crying, outward expression, permanence, incapacity, lack of care or total absence of happiness."
  }
];

export const FELT_CONDITIONS = [...EARLIER_FELT_CONDITIONS,...FEAR_CONDITIONS,...ANGER_CONDITIONS];
