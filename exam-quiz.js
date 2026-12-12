{
  const get = id => document.getElementById(id);
  const subject = get('quiz-subject');
  const number = get('quiz-number');
  const topic = get('quiz-topic');
  const form = get('exam-quiz-form');
  const answer = get('quiz-answer');
  const check = get('quiz-check');
  const result = get('quiz-result');
  const next = get('quiz-next');
  const selfCheck = get('quiz-self-check');
  let queue = [];
  let position = 0;
  let submitted = false;

  function option(label, value) {
    const item = document.createElement('option');
    item.textContent = label;
    item.value = value;
    return item;
  }

  function hideAttempt() {
    form.hidden = true;
    result.hidden = true;
    answer.value = '';
    get('quiz-verdict').textContent = '';
    get('quiz-reasoning').textContent = '';
    get('quiz-correct').textContent = '';
    queue = [];
  }

  function chooseNumber() {
    topic.replaceChildren(option('Все темы этого номера', 'all'),
      ...examTopics[subject.value][number.value].map(([title], index) => option(title, String(index))));
    topic.value = 'all';
    hideAttempt();
  }

  function chooseSubject() {
    number.replaceChildren(...examCourses[subject.value].lessons.map(([title], index) =>
      option('№ ' + (index + 1) + ' · ' + title, String(index + 1))));
    number.value = '1';
    chooseNumber();
  }

  function showQuestion() {
    const [title, , , prompt] = queue[position];
    form.hidden = false;
    result.hidden = true;
    answer.value = '';
    answer.readOnly = false;
    check.hidden = false;
    submitted = false;
    get('quiz-title').textContent = title;
    get('quiz-position').textContent = 'Вопрос ' + (position + 1) + ' из ' + queue.length;
    get('quiz-prompt').textContent = prompt;
    get('quiz-correct').textContent = '';
    get('quiz-reasoning').textContent = '';
    get('quiz-verdict').textContent = '';
    answer.focus();
  }

  function verification(userAnswer, expected) {
    if (subject.value === 'math' && Number(number.value) <= examCourses.math.shortCount) {
      return compareNumericAnswers(userAnswer, expected);
    }
    return null;
  }

  function saveGrade(correct) {
    const subjectLabel = subject.options[subject.selectedIndex].textContent;
    recordExamAnswer(subjectLabel + ' № ' + number.value + ' · ' + queue[position][0], correct);
    get('quiz-verdict').textContent = correct ? 'Верно.' : 'Тема добавлена в план повторения.';
    selfCheck.hidden = true;
    next.hidden = false;
  }

  subject.addEventListener('change', chooseSubject);
  number.addEventListener('change', chooseNumber);
  topic.addEventListener('change', hideAttempt);
  get('quiz-start').onclick = () => {
    const candidates = examTopics[subject.value][number.value];
    queue = topic.value === 'all' ? candidates : [candidates[Number(topic.value)]];
    position = 0;
    showQuestion();
  };
  form.onsubmit = event => {
    event.preventDefault();
    if (submitted || !queue.length) return;
    if (!answer.value.trim()) {
      answer.value = '';
      answer.reportValidity();
      return;
    }
    const [, , , , reasoning, expected] = queue[position];
    submitted = true;
    answer.readOnly = true;
    check.hidden = true;
    const grade = verification(answer.value, expected);
    get('quiz-reasoning').textContent = reasoning;
    get('quiz-correct').textContent = expected;
    next.textContent = position + 1 < queue.length ? 'Следующий вопрос' : 'Завершить тест';
    result.hidden = false;
    next.hidden = grade === null;
    selfCheck.hidden = grade !== null;
    if (grade === null) get('quiz-verdict').textContent = 'Сверь ответ с разбором и отметь результат.';
    else saveGrade(grade);
  };
  get('quiz-self-correct').onclick = () => {
    if (!result.hidden && !selfCheck.hidden) saveGrade(true);
  };
  get('quiz-self-review').onclick = () => {
    if (!result.hidden && !selfCheck.hidden) saveGrade(false);
  };
  next.onclick = () => {
    position++;
    if (position < queue.length) showQuestion();
    else {
      hideAttempt();
      get('quiz-start').focus();
    }
  };
  chooseSubject();
}
