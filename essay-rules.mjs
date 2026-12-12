export function countEssayWords(text) {
  return (text.match(/\p{L}+(?:[-‑]\p{L}+)*/gu) || []).length;
}

export const essayCriteria = [
  'Соответствие теме',
  'Аргументация с опорой на литературный материал',
  'Композиция и логика рассуждения',
  'Качество письменной речи',
  'Грамотность'
];

export function essayVerdict(criteria) {
  return criteria[0].pass && criteria[1].pass && criteria.slice(2).some(item => item.pass) ? 'зачёт' : 'незачёт';
}
