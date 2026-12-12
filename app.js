const $ = id => document.getElementById(id);
const storageKey = 'study-in-focus-v1';
let state = {};
try { state = JSON.parse(localStorage.getItem(storageKey)) || {}; } catch {}
const views = ['home', 'materials', 'explain', 'theory', 'quiz', 'check', 'photo-review', 'essay-review', 'plan', 'stats', 'profile'];
const themeInputs = [...document.querySelectorAll('input[name=theme]')];
state.examHistory ??= [];
$('notes').value = state.draft || '';
function save() {
  try { localStorage.setItem(storageKey, JSON.stringify(state)); }
  catch { $('status').textContent = 'Хранилище недоступно. Изменения сохранятся до закрытия страницы.'; }
}
function openView(view) {
  for (const id of views) $(id).hidden = id !== view;
  for (const button of document.querySelectorAll('[data-view]')) {
    if (button.dataset.view === view) button.setAttribute('aria-current', 'page');
    else button.removeAttribute('aria-current');
  }
  window.scrollTo(0, 0);
  if (view === 'home') renderHistory();
}
document.querySelectorAll('[data-view], [data-open]').forEach(button => {
  button.onclick = () => openView(button.dataset.view || button.dataset.open);
});
function setDraft(text, example = null) {
  $('notes').value = text;
  state.draft = text;
  state.draftExample = example;
  save();
}
$('notes').oninput = () => setDraft($('notes').value);
{
  const dialog = $('sample-dialog');
  const subject = $('sample-subject');
  const number = $('sample-number');
  const topic = $('sample-topic');

  function populate(select, labels) {
    select.replaceChildren(...labels.map((label, index) => {
      const option = document.createElement('option');
      option.value = String(index);
      option.textContent = label;
      return option;
    }));
    select.value = '0';
  }

  function selection() {
    return { subject: subject.value, number: Number(number.value) + 1, topic: Number(topic.value) };
  }

  function preview() {
    $('sample-preview').textContent = getCatalogExample(selection())[3];
  }

  function updateTopics() {
    const topics = examTopics[subject.value][Number(number.value) + 1];
    populate(topic, ['Общий разбор', ...topics.map(([title]) => title)]);
    preview();
  }

  function updateNumbers() {
    populate(number, examCourses[subject.value].lessons.map(([title], index) => '№ ' + (index + 1) + ' · ' + title));
    updateTopics();
  }

  subject.addEventListener('change', updateNumbers);
  number.addEventListener('change', updateTopics);
  topic.addEventListener('change', preview);
  updateNumbers();
  $('sample').onclick = () => dialog.showModal();
  $('sample-use').onclick = () => {
    const example = selection();
    setDraft(getCatalogExample(example)[3], example);
    dialog.close();
    $('notes').focus();
  };
}

function getCatalogExample(example) {
  if (!example || !Object.hasOwn(examCourses, example.subject)) return null;
  const overview = examCourses[example.subject].lessons[example.number - 1];
  const topics = examTopics[example.subject][example.number];
  if (!overview || !topics) return null;
  return example.topic === 0 ? overview : topics[example.topic - 1] || null;
}
$('file').onchange = async event => {
  const [file] = event.target.files;
  event.target.value = '';
  if (!file) return;
  $('status').textContent = '';
  if (!/\.(txt|md)$/i.test(file.name) || file.size > 64000) {
    $('status').textContent = 'Выбери текстовый файл TXT или MD размером до 64 КБ.';
    return;
  }
  try {
    const content = await file.text();
    if (content.length > 16000) throw new Error('В конспекте должно быть не больше 16 000 символов.');
    setDraft(content);
  } catch (error) {
    $('status').textContent = error.message || 'Не удалось прочитать файл.';
  }
};
function makeLocalStudy(text) {
  const lines = [...new Set(text.split(/\n+|(?<=[.!?])\s+/).map(item => item.trim()).filter(item => item.length >= 16))].slice(0, 8);
  return { summary: lines.map(line => '• ' + line).join('\n\n'), mode: 'local' };
}
function renderHistory() {
  const { total, correct } = state.examHistory.reduce((sum, attempt) => ({
    total: sum.total + attempt.total, correct: sum.correct + attempt.correct
  }), { total: 0, correct: 0 });
  $('meter').value = total ? Math.round(correct / total * 100) : 0;
  const accuracy = total ? Math.round(correct / total * 100) + '%' : '—';
  $('home-count').textContent = total;
  $('home-percent').textContent = accuracy;
  $('history-text').textContent = total ? 'Ответов: ' + total + ' · общая точность: ' + accuracy : 'История появится после прохождения теста.';
  const canvas = $('trend');
  const context = canvas.getContext('2d');
  if (!context) return;
  const { width, height } = canvas;
  const attempts = state.examHistory.slice(-8);
  const points = attempts.map((attempt, index) => [
    attempts.length === 1 ? width / 2 : 10 + index * (width - 20) / (attempts.length - 1),
    height - 12 - (height - 24) * attempt.correct
  ]);
  const accent = getComputedStyle(document.documentElement).getPropertyValue('--accent').trim();
  context.clearRect(0, 0, width, height);
  context.strokeStyle = '#ffffff46';
  context.beginPath();
  context.moveTo(10, height - 12);
  context.lineTo(width - 10, height - 12);
  context.stroke();
  if (!points.length) return;
  context.strokeStyle = accent;
  context.fillStyle = accent;
  context.lineWidth = 2.5;
  context.beginPath();
  points.forEach(([x, y], index) => index ? context.lineTo(x, y) : context.moveTo(x, y));
  context.stroke();
  for (const [x, y] of points) {
    context.beginPath();
    context.arc(x, y, 4, 0, Math.PI * 2);
    context.fill();
  }
}
function render() {
  const study = state.study;
  $('mode').textContent = study?.mode === 'catalog' ? 'Разбор примера из теории ЕГЭ' :
    study?.mode === 'ai' ? 'Разбор с ИИ' : study ? 'Ключевые фрагменты конспекта · локальный режим' : '';
  $('summary').textContent = study?.summary || 'Добавь материал и нажми «Разобрать материал».';
  const latest = new Map(state.examHistory.map(attempt => [attempt.topic, attempt.correct]));
  const gaps = [...latest].filter(([, correct]) => !correct).map(([topic]) => topic);
  $('plan-intro').textContent = latest.size ? 'План учитывает последние проверенные ответы по темам.' :
    'Пройди тренировку по профильной математике или русскому языку.';
  $('tip-text').textContent = gaps.length ? 'Повтори тему «' + gaps[0] + '».' :
    latest.size ? 'Выбери новую тему ЕГЭ для тренировки.' : 'Выбери предмет и реши первое задание ЕГЭ.';
  $('tip-action').dataset.open = gaps.length ? 'plan' : 'quiz';
  renderHistory();
  $('steps').replaceChildren(...gaps.map(topic => {
    const label = document.createElement('label');
    label.className = 'step';
    const input = document.createElement('input');
    input.type = 'checkbox';
    input.checked = (state.examDone || []).includes(topic);
    input.onchange = () => {
      state.examDone = (state.examDone || []).filter(item => item !== topic);
      if (input.checked) state.examDone.push(topic);
      save();
    };
    label.append(input, ' Повтори тему «' + topic + '» и реши задание ещё раз.');
    return label;
  }));
}

function recordExamAnswer(topic, correct) {
  state.examHistory.push({ topic, total: 1, correct: Number(correct) });
  if (!correct) state.examDone = (state.examDone || []).filter(item => item !== topic);
  save();
  render();
}

$('prepare').onclick = async () => {
  const text = $('notes').value.trim();
  const catalogExample = getCatalogExample(state.draftExample);
  const isCatalog = catalogExample?.[3] === text;
  if (!isCatalog && text.length < 30) {
    $('status').textContent = 'Добавь хотя бы 30 символов учебного текста.';
    return;
  }
  $('prepare').disabled = true;
  $('status').textContent = 'Готовлю разбор…';
  let study = isCatalog ? {
    summary: [catalogExample[4], catalogExample[5]].join('\n\n'),
    mode: 'catalog'
  } : null;
  let notice = '';
  try {
    if (!isCatalog && location.protocol !== 'file:') {
      const response = await fetch('/api/study', {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ text, initData: window.Telegram?.WebApp?.initData }),
        signal: AbortSignal.timeout(45000)
      });
      if (response.ok) study = await response.json();
      else if (![404, 405, 503].includes(response.status)) throw new Error();
    }
  } catch {
    notice = 'ИИ сейчас недоступен. Показан локальный разбор.';
  } finally {
    $('prepare').disabled = false;
  }
  state.study = study || makeLocalStudy(text);
  $('status').textContent = notice;
  save();
  render();
  openView('explain');
};
window.Telegram?.WebApp?.ready();
for (const input of themeInputs) {
  input.checked = input.value === (state.theme || 'blue');
  input.onchange = () => {
    state.theme = input.value;
    document.documentElement.dataset.theme = input.value;
    save();
    renderHistory();
  };
}
document.documentElement.dataset.theme = themeInputs.find(input => input.checked)?.value || 'blue';
render();

