// Generated reviewed definitions; exact prior dependencies and sounds are preserved.
export const ANGER_CONDITIONS = [
  {
    "pattern": "angry",
    "predicate": "CMP:cb08e472d5553618f3c93a4b",
    "key": "felt_anger",
    "wording": "is angry",
    "role": "experiencer",
    "compoundSlots": {
      "experiencer": [
        "h",
        "s-experiencer"
      ]
    },
    "semanticNote": "The bound experiencer consciously feels anger: a felt emotional stance of protest or opposition toward a perceived offense, frustration or obstruction. The appraisal can be mistaken, imagined, diffuse or unspecified; no actual wrongdoing, harm or danger is asserted. This state does not by itself establish blame, aggression, an action or intention, intensity, onset, duration, a diagnosis or absence of other feelings. A specified target of anger is a separate relationship. Irritation or frustration without felt anger, figurative angry weather and descriptions of outward expression alone are excluded."
  }
];
export const CAUSED_ANGER = {
  "predicate": "CMP:51775eb8e0e1b2d768d7820d",
  "code": 95,
  "compoundSlots": {
    "cause": [
      "s-cause"
    ],
    "experiencer": [
      "q-anger",
      "h",
      "s-experiencer"
    ]
  },
  "semanticNote": "A cause productively brings about the bound experiencer's consciously felt anger. The exact anger dependency supplies that same experiencer's felt emotional stance without asserting actual wrongdoing, harm or danger. ORI:211 supplies the operative dependence of this anger on the cause's contribution; this explicit convention makes that contribution causally productive rather than merely correlated or a necessary background. The cause need not be the target of anger, a conscious agent, intentional or blameworthy. No direct contact, mechanism, intensity, aggression or duration is asserted. The causal contribution and felt result remain together inside the event's ordered scopes."
};
