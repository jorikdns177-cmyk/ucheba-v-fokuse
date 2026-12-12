import { countEssayWords, essayCriteria } from './essay-rules.mjs';

const get = id => document.getElementById(id);
const essayField = get('essay-review-form').elements.essay;
essayField.addEventListener('input', () => {
  get('essay-word-count').textContent = 'Примерный объём — ' + countEssayWords(essayField.value) +
    ' слов. Минимум — 250, рекомендуемый объём — от 350.';
});

async function preparePhoto(file) {
  if (!file || !['image/jpeg', 'image/png', 'image/webp'].includes(file.type) || file.size > 20000000) {
    throw new Error('Выбери фото JPG, PNG или WebP размером до 20 МБ.');
  }
  const bitmap = await createImageBitmap(file).catch(() => { throw new Error('Не удалось открыть фото. Попробуй загрузить JPG.'); });
  const canvas = document.createElement('canvas');
  const scale = Math.min(1, 2000 / Math.max(bitmap.width, bitmap.height));
  canvas.width = Math.max(1, Math.round(bitmap.width * scale));
  canvas.height = Math.max(1, Math.round(bitmap.height * scale));
  const context = canvas.getContext('2d');
  context.fillStyle = '#fff';
  context.fillRect(0, 0, canvas.width, canvas.height);
  context.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  bitmap.close();
  const image = canvas.toDataURL('image/jpeg', 0.85);
  if (image.length > 2800000) throw new Error('Фото слишком большое. Попробуй переснять только страницу с решением.');
  return image;
}

function showTheory(subject, task) {
  const subjectSelect = get('exam-subject');
  const numberSelect = get('exam-number');
  subjectSelect.value = subject;
  subjectSelect.dispatchEvent(new Event('change'));
  numberSelect.value = String(task);
  numberSelect.dispatchEvent(new Event('change'));
  get('exam-topic').value = '0';
  get('exam-topic').dispatchEvent(new Event('change'));
  openView('theory');
}

function renderReview(container, review, subject) {
  function add(tag, text) {
    const node = document.createElement(tag);
    node.textContent = text;
    container.append(node);
  }
  container.replaceChildren();
  if (review.words !== undefined) add('p', 'Примерный объём — ' + review.words + ' слов.');
  if (review.verdict) add('h3', 'Предварительно по К1–К5 — ' + review.verdict);
  add('p', review.summary);
  if (review.status === 'unreadable') {
    container.hidden = false;
    return;
  }
  if (review.transcription) {
    add('h3', 'Что распознано');
    add('p', review.transcription);
  }
  if (Array.isArray(review.criteria)) review.criteria.forEach((item, index) => {
    add('h4', 'К' + (index + 1) + ' · ' + essayCriteria[index] + ' · ' + (item.pass ? 'зачёт' : 'незачёт'));
    add('p', item.comment);
  });
  if (Array.isArray(review.errors) && review.errors.length) {
    add('h3', 'Ошибки и исправления');
    for (const error of review.errors) {
      if (!error || typeof error.reason !== 'string' || typeof error.fix !== 'string') continue;
      if (error.fragment) add('h4', String(error.fragment));
      add('p', error.reason);
      add('p', error.fix);
      const task = Number(error.task);
      if (subject && Number.isInteger(task) && examCourses[subject].lessons[task - 1]) {
        const button = document.createElement('button');
        button.textContent = 'Теория № ' + task + ' · ' + examCourses[subject].lessons[task - 1][0];
        button.onclick = () => showTheory(subject, task);
        container.append(button);
      }
    }
  }
  if (review.solution) {
    add('h3', 'Как решить правильно');
    add('p', review.solution);
  }
  container.hidden = false;
}

for (const mode of ['photo', 'essay']) {
  const form = get(mode + '-review-form');
  const status = get(mode + '-review-status');
  const container = get(mode + '-review-result');
  form.addEventListener('submit', async event => {
    event.preventDefault();
    const button = form.querySelector('button[type=submit]');
    if (button.disabled) return;
    const fields = new FormData(form);
    const subject = fields.get('subject');
    const input = { mode, initData: window.Telegram?.WebApp?.initData };
    button.disabled = true;
    container.replaceChildren();
    container.hidden = true;
    status.textContent = 'Проверяю…';
    try {
      if (mode === 'essay') {
        input.topic = fields.get('topic').trim();
        input.text = fields.get('essay').trim();
        if (!input.topic || !input.text) throw new Error('Введи тему и текст сочинения.');
        const words = countEssayWords(input.text);
        if (words < 250) {
          renderReview(container, { words, summary: 'По объёму — незачёт. Допиши сочинение до 250 слов. ФИПИ рекомендует от 350 слов.' });
          return;
        }
      } else {
        input.subject = subject;
        input.catalog = examCourses[subject].lessons.map(([title], index) => (index + 1) + ' ' + title).join('\n');
        input.text = fields.get('condition').trim();
        input.image = await preparePhoto(fields.get('photo'));
      }
      const response = await fetch('/api/review', {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(input), signal: AbortSignal.timeout(45000)
      });
      if (response.status === 503) throw new Error('ИИ-проверка пока не подключена.');
      if (response.status === 403) throw new Error('Открой приложение из Telegram с аккаунта, которому выдан доступ к ИИ-проверке.');
      if (response.status === 429) throw new Error('Gemini ограничил число запросов. Попробуй позже.');
      if (!response.ok) throw new Error('Проверка не завершилась. Попробуй отправить работу ещё раз.');
      renderReview(container, await response.json(), subject);
    } catch (error) {
      status.textContent = error.message || 'Проверка не завершилась.';
    } finally {
      if (status.textContent === 'Проверяю…') status.textContent = '';
      button.disabled = false;
    }
  });
}
