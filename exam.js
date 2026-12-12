{
  const subject = document.getElementById('exam-subject');
  const number = document.getElementById('exam-number');
  const topic = document.getElementById('exam-topic');
  const get = id => document.getElementById('exam-' + id);
  const selection = {};
  const topicSelection = new Map();
  const favoriteKey = 'study-in-focus-favorites-v1';
  const favorites = new Set();
  const saveButton = get('save');
  const saveStatus = get('save-status');
  const sourceBase = 'https://doc.fipi.ru/ege/demoversii-specifikacii-kodifikatory/2027/';

  function getFavoriteInfo(id) {
    const [course, task, ...parts] = id.split(':');
    const name = parts.join(':');
    if (!/^[1-9]\d*$/.test(task || '')) return null;
    const lesson = Object.hasOwn(examCourses, course) ? examCourses[course].lessons[Number(task) - 1] : null;
    if (!lesson) return null;
    const index = name === 'Общий разбор' ? 0 : examTopics[course][task].findIndex(([title]) => title === name) + 1;
    if (!index && name !== 'Общий разбор') return null;
    const label = course === 'math' ? 'Профильная математика' : 'Русский язык';
    const title = index ? lesson[0] + ' · ' + name : lesson[0];
    return { course, task, index: String(index), caption: label + ' № ' + task + ' · ' + title };
  }

  try {
    const saved = JSON.parse(localStorage.getItem(favoriteKey));
    if (Array.isArray(saved)) {
      for (const id of saved) {
        if (typeof id === 'string' && getFavoriteInfo(id)) favorites.add(id);
      }
    }
  } catch {}

  function currentFavorite() {
    return [subject.value, number.value, get('topic-title').textContent].join(':');
  }

  function renderSaveButton() {
    const saved = favorites.has(currentFavorite());
    saveButton.textContent = saved ? '★ В избранном' : '☆ В избранное';
    saveButton.setAttribute('aria-pressed', String(saved));
  }

  function renderFavorites() {
    get('favorites-empty').hidden = favorites.size > 0;
    get('favorites-toggle').textContent = favorites.size ? 'Избранное (' + favorites.size + ')' : 'Избранное';
    get('favorites-list').replaceChildren(...Array.from(favorites, id => {
      const { course, task, index, caption } = getFavoriteInfo(id);
      const item = document.createElement('li');
      const open = document.createElement('button');
      open.textContent = caption;
      open.onclick = () => {
        subject.value = course;
        selection[course] = task;
        topicSelection.set(course + ':' + task, index);
        setSubject();
        get('lesson').scrollIntoView({ block: 'nearest' });
      };
      const remove = document.createElement('button');
      remove.textContent = '×';
      remove.setAttribute('aria-label', 'Удалить из избранного: ' + caption);
      remove.onclick = () => {
        changeFavorite(id);
        get('favorites-toggle').focus();
      };
      item.append(open, remove);
      return item;
    }));
  }

  function changeFavorite(id) {
    const removed = favorites.delete(id);
    if (!removed) favorites.add(id);
    saveStatus.textContent = removed ? 'Удалено из избранного.' : 'Добавлено в избранное.';
    try { localStorage.setItem(favoriteKey, JSON.stringify([...favorites])); }
    catch { saveStatus.textContent = 'Хранилище недоступно. Изменение действует до закрытия страницы.'; }
    renderSaveButton();
    renderFavorites();
  }

  function renderLesson() {
    const course = examCourses[subject.value];
    const index = Number(number.value) - 1;
    const [title, ...overview] = course.lessons[index];
    const selected = examTopics[subject.value][number.value][Number(topic.value) - 1];
    const [rule, steps, prompt, reasoning, answer, mistake] = selected ? selected.slice(1) : overview;
    const points = course.points[index];
    const format = index < course.shortCount ? 'Краткий ответ' : 'Развёрнутый ответ';
    const pointsLabel = points === 1 ? 'балл' : [2, 3, 4].includes(points) ? 'балла' : 'баллов';
    get('title').textContent = '№ ' + number.value + ' · ' + title;
    get('format').textContent = format + ' · до ' + points + ' ' + pointsLabel;
    get('topic-title').textContent = selected?.[0] || 'Общий разбор';
    get('rule').textContent = rule;
    get('reference-title').textContent = subject.value === 'math' ? 'Формулы и свойства' : 'Правила и подсказки';
    const facts = examReference[subject.value][index];
    const specific = selected ? examTopicReference[subject.value + ':' + number.value + ':' + selected[0]] : null;
    get('reference').replaceChildren(...(specific || facts).map(fact => {
      const item = document.createElement('li');
      item.textContent = fact;
      return item;
    }));
    saveStatus.textContent = '';
    renderSaveButton();
    get('steps').replaceChildren(...steps.split('|').map(step => {
      const item = document.createElement('li');
      item.textContent = step;
      return item;
    }));
    get('prompt').textContent = prompt;
    get('reasoning').textContent = reasoning;
    get('answer').textContent = !selected && subject.value === 'russian' && index === 26 ? answer : 'Ответ: ' + answer;
    get('mistake').textContent = mistake;
    get('solution').open = true;
    get('source').href = sourceBase + course.archive;
  }

  function setNumber() {
    const isPlaneGeometry = subject.value === 'math' && ['1', '17'].includes(number.value);
    get('topic-label').textContent = isPlaneGeometry ? 'Фигура' : 'Тип задания';
    const names = ['Общий разбор', ...examTopics[subject.value][number.value].map(([title]) => title)];
    topic.replaceChildren(...names.map((title, index) => {
      const option = document.createElement('option');
      option.value = String(index);
      option.textContent = title;
      return option;
    }));
    topic.value = topicSelection.get(subject.value + ':' + number.value) || '0';
    renderLesson();
  }

  function setSubject() {
    number.replaceChildren(...examCourses[subject.value].lessons.map(([title], index) => {
      const option = document.createElement('option');
      option.value = String(index + 1);
      option.textContent = '№ ' + option.value + ' · ' + title;
      return option;
    }));
    number.value = selection[subject.value] || '1';
    setNumber();
  }

  subject.addEventListener('change', setSubject);
  number.addEventListener('change', () => {
    selection[subject.value] = number.value;
    setNumber();
  });
  topic.addEventListener('change', () => {
    topicSelection.set(subject.value + ':' + number.value, topic.value);
    renderLesson();
  });
  saveButton.onclick = () => changeFavorite(currentFavorite());
  get('favorites-toggle').onclick = () => {
    const panel = get('favorites');
    panel.hidden = !panel.hidden;
    get('favorites-toggle').setAttribute('aria-expanded', String(!panel.hidden));
  };
  setSubject();
  renderFavorites();
}
