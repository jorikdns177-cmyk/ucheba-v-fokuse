function compareNumericAnswers(userAnswer, expected) {
  function decimal(value) {
    const parts = value.trim().replaceAll('−', '-').replaceAll(',', '.').match(/^([+-]?)(\d+)(?:\.(\d+))?$/);
    if (!parts) return null;
    const [, sign, whole, fractional = ''] = parts;
    const integer = whole.replace(/^0+(?=\d)/, '');
    const fraction = fractional.replace(/0+$/, '');
    const minus = sign === '-' && (integer !== '0' || fraction) ? '-' : '';
    return minus + integer + '.' + fraction;
  }
  const actual = decimal(userAnswer);
  const target = decimal(expected);
  return actual === null || target === null ? null : actual === target;
}
