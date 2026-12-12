{
  const get = id => document.getElementById('check-' + id);
  const subject = get('subject');
  const number = get('number');
  const example = get('example');
  const answer = get('answer');
  const result = get('result');
  const self = get('self');
  let version = 0;
  let checkedAnswer = null;

  function populate(select, labels) {
    select.replaceChildren(...labels.map((label, index) => {
      const option = document.createElement('option');
      option.value = String(index);
      option.textContent = label;
      return option;
    }));
    select.value = '0';
  }

  function course() {
    return examCourses[subject.value];
  }

  function lesson() {
    const index = Number(number.value);
    return Number(example.value) === 0 ? course().lessons[index] :
      examTopics[subject.value][index + 1][Number(example.value) - 1];
  }

  function resetResult() {
    version++;
    checkedAnswer = null;
    result.hidden = true;
    self.hidden = true;
    get('file-status').textContent = '';
    for (const id of ['verdict', 'reasoning', 'correct', 'mistake']) get(id).textContent = '';
  }

  function setExample() {
    resetResult();
    answer.value = '';
    const [title, , , prompt] = lesson();
    get('title').textContent = title;
    get('prompt').textContent = prompt;
    get('format').textContent = Number(number.value) < course().shortCount ?
      'Краткий ответ · совпадение проверяется автоматически, если формат позволяет' :
      'Развёрнутый ответ · сверка по образцу решения';
  }

  function setNumber() {
    const variants = examTopics[subject.value][Number(number.value) + 1];
    populate(example, ['Пример из общего разбора', ...variants.map(([title]) => title)]);
    setExample();
  }

  function setSubject() {
    populate(number, course().lessons.map(([title], index) => '№ ' + (index + 1) + ' · ' + title));
    setNumber();
  }

  function record(correct) {
    const label = subject.options[subject.selectedIndex].textContent;
    recordExamAnswer(label + ' № ' + (Number(number.value) + 1) + ' · ' + lesson()[0], correct);
    self.hidden = true;
    get('verdict').textContent = correct ? 'Верно.' : 'Есть что повторить. Тема добавлена в план.';
  }

  subject.addEventListener('change', setSubject);
  number.addEventListener('change', setNumber);
  example.addEventListener('change', setExample);
  answer.addEventListener('input', resetResult);
  get('file').onchange = async event => {
    const [file] = event.target.files;
    event.target.value = '';
    if (!file) return;
    const request = ++version;
    if (!/\.(txt|md)$/i.test(file.name) || file.size > 64000) {
      get('file-status').textContent = 'Выбери файл TXT или MD размером до 64 КБ.';
      return;
    }
    try {
      const text = await file.text();
      if (request !== version) return;
      if (!text.trim() || text.length > 16000) {
        get('file-status').textContent = 'В файле должен быть текст решения до 16 000 символов.';
        return;
      }
      answer.value = text;
      resetResult();
      get('file-status').textContent = 'Решение загружено. Нажми «Проверить».';
    } catch {
      if (request === version) get('file-status').textContent = 'Не удалось прочитать файл.';
    }
  };
  get('form').onsubmit = event => {
    event.preventDefault();
    const input = answer.value.trim();
    if (!input || input === checkedAnswer) return;
    checkedAnswer = input;
    const [, , , , reasoning, expected, mistake] = lesson();
    const short = Number(number.value) < course().shortCount;
    const normalize = value => value.trim().toLocaleLowerCase('ru').replace(/\s+/g, ' ');
    let grade = null;
    if (short && normalize(input) === normalize(expected)) grade = true;
    else if (short && subject.value === 'math') grade = compareNumericAnswers(input, expected);
    get('reasoning').textContent = reasoning;
    get('correct').textContent = expected;
    get('mistake').textContent = mistake;
    result.hidden = false;
    self.hidden = grade !== null;
    if (grade === null) get('verdict').textContent = 'Сверь свой ответ с образцом и отметь результат.';
    else record(grade);
  };
  get('self-correct').onclick = () => { if (!self.hidden) record(true); };
  get('self-review').onclick = () => { if (!self.hidden) record(false); };
  setSubject();
}
