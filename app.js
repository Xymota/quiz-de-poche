const byId = (id) => document.getElementById(id);
const letters = 'ABCD';
const formatLabels = { qcm: 'QCM', vrai_faux: 'Vrai ou faux', qui_suis_je: 'Qui suis-je ?' };
const storageKey = 'quiz-de-poche:prepared:v1';
const recentKey = 'quiz-de-poche:recent:v1';
const recentLimit = 30;
const views = ['home', 'setup', 'play', 'done'];
let bank = [];
let deck = [];
let index = 0;
let prepared = false;
let savedDeck = [];
let recentCards = [];

// Excel can export either semicolon- or comma-separated UTF-8 CSV.
function readBank(source) {
  const csv = source.replace(/^\uFEFF/, '');
  const separator = csv.split(/\r?\n/, 1)[0].includes(';') ? ';' : ',';
  const rows = [];
  let row = [];
  let field = '';
  let quoted = false;

  for (let i = 0; i <= csv.length; i++) {
    const char = csv[i];
    if (quoted) {
      if (char === '"' && csv[i + 1] === '"') {
        field += '"';
        i++;
      } else if (char === '"') {
        quoted = false;
      } else if (char === undefined) {
        throw new Error('Un champ du CSV contient des guillemets non fermés.');
      } else {
        field += char;
      }
    } else if (char === '"' && field === '') {
      quoted = true;
    } else if (char === separator || char === '\n' || char === '\r' || char === undefined) {
      row.push(field.trim());
      field = '';
      if (char !== separator) {
        if (row.some(Boolean)) rows.push(row);
        row = [];
        if (char === '\r' && csv[i + 1] === '\n') i++;
      }
    } else {
      field += char;
    }
  }

  const header = rows.shift() ?? [];
  const columns = ['question', ...letters, 'bonne_reponse', 'theme', 'ages'];
  if (columns.some((name) => !header.includes(name))) {
    throw new Error('Vérifie les noms des colonnes du CSV.');
  }
  if (!rows.length) throw new Error('Le CSV ne contient aucune question.');

  return rows.map((cells, i) => {
    const get = (name) => cells[header.indexOf(name)] ?? '';
    const format = get('format') || 'qcm';
    const correct = get('bonne_reponse');
    const entry = {
      format, question: get('question'), theme: get('theme'),
      options: [...letters].map(get),
      correct: format === 'qcm' ? correct.toUpperCase() : correct,
      ages: get('ages').split('|').map((age) => age.trim()).filter(Boolean),
      explanation: get('explication'),
    };
    if (format === 'vrai_faux') entry.options = ['Vrai', 'Faux'];
    if (format === 'qui_suis_je') {
      entry.options = [];
      entry.clues = ['indice_1', 'indice_2', 'indice_3'].map(get);
    }
    if (cells.length !== header.length || !validQuestion(entry)) {
      throw new Error(`Vérifie la question n° ${i + 1} dans le CSV.`);
    }
    return entry;
  });
}

function validQuestion(entry) {
  const hasText = (value) => typeof value === 'string' && value.trim().length > 0;
  if (!entry || !hasText(entry.question) || !hasText(entry.theme)
    || !Array.isArray(entry.options) || !Array.isArray(entry.ages)
    || !entry.ages.length || !entry.ages.every(hasText)) return false;

  switch (entry.format ?? 'qcm') {
    case 'qcm':
      return entry.options.length === 4 && entry.options.every(hasText) && [...letters].includes(entry.correct);
    case 'vrai_faux':
      return entry.options.length === 2 && entry.options[0] === 'Vrai' && entry.options[1] === 'Faux'
        && entry.options.includes(entry.correct);
    case 'qui_suis_je':
      return entry.options.length === 0 && hasText(entry.correct)
        && Array.isArray(entry.clues) && entry.clues.length === 3 && entry.clues.every(hasText);
    default:
      return false;
  }
}

function filterBank(questions, themes, ages, formats = []) {
  return questions.filter((entry) => (!themes.length || themes.includes(entry.theme))
    && (!ages.length || entry.ages.some((age) => ages.includes(age)))
    && (!formats.length || formats.includes(entry.format ?? 'qcm')));
}

function answerText(card) {
  return (card.format ?? 'qcm') === 'qcm' ? card.options[letters.indexOf(card.correct)] : card.correct;
}

function cardKey(card) {
  return JSON.stringify([card.format ?? 'qcm', card.theme, card.question, answerText(card), card.clues ?? []]);
}

function readRecentCards() {
  try {
    const stored = JSON.parse(localStorage.getItem(recentKey));
    if (Array.isArray(stored)) return stored.filter((key) => typeof key === 'string').slice(-recentLimit);
  } catch {
    // Keep the in-memory history if browser storage is disabled.
  }
  return recentCards;
}

function rememberCard(card) {
  const key = cardKey(card);
  recentCards = [...readRecentCards().filter((previous) => previous !== key), key].slice(-recentLimit);
  try {
    localStorage.setItem(recentKey, JSON.stringify(recentCards));
  } catch {
    // The history still works for the current page.
  }
}

function draw(questions, count) {
  const history = new Map(readRecentCards().map((key, index) => [key, index]));
  const pool = questions.map((card) => ({
    card, seen: history.get(cardKey(card)) ?? -1, format: card.format ?? 'qcm',
  }));
  for (let i = pool.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [pool[i], pool[j]] = [pool[j], pool[i]];
  }

  const themes = new Map();
  const formats = new Map();
  const result = [];
  while (pool.length && result.length < count) {
    let bestIndex = 0;
    let bestRank = Infinity;
    for (const [i, candidate] of pool.entries()) {
      const repeats = (themes.get(candidate.card.theme) ?? 0) + (formats.get(candidate.format) ?? 0);
      // Unseen cards come first. Within each group, favor themes and formats used less often.
      const rank = (candidate.seen < 0 ? 0 : (count * 2 + 1) * (recentLimit + 1))
        + repeats * (recentLimit + 1) + Math.max(0, candidate.seen);
      if (rank < bestRank) {
        bestRank = rank;
        bestIndex = i;
      }
    }
    const [{ card, format }] = pool.splice(bestIndex, 1);
    result.push(card);
    themes.set(card.theme, (themes.get(card.theme) ?? 0) + 1);
    formats.set(format, (formats.get(format) ?? 0) + 1);
  }
  return result;
}

function show(view, focus) {
  if (view !== 'play' && document.fullscreenElement === byId('play')) {
    document.exitFullscreen().catch(() => {});
  }
  document.body.classList.toggle('in-quiz', view === 'play');
  for (const id of views) byId(id).hidden = view !== id;
  window.scrollTo(0, 0);
  if (!focus) focus = byId(view).querySelector('h1[tabindex]');
  focus?.focus({ preventScroll: true });
}

function start(questions, canSave = false) {
  deck = questions;
  index = 0;
  prepared = canSave;
  byId('save').hidden = !prepared;
  byId('save-status').textContent = '';
  show('play');
  renderCard();
}

function renderCard() {
  const card = deck[index];
  rememberCard(card);
  const format = card.format ?? 'qcm';
  byId('position').textContent = `Question ${index + 1} / ${deck.length}`;
  byId('progress').max = deck.length;
  byId('progress').value = index + 1;
  byId('theme').textContent = format === 'vrai_faux' ? `${card.theme} · ${formatLabels[format]}` : card.theme;
  byId('question').textContent = card.question;
  byId('answers').replaceChildren(...card.options.map((option, i) => {
    const item = document.createElement('li');
    if (format === 'qcm') {
      const letter = document.createElement('span');
      letter.className = 'letter';
      letter.textContent = letters[i];
      item.append(letter);
    }
    item.append(document.createTextNode(option));
    return item;
  }));
  byId('answers').hidden = !card.options.length;
  byId('clue-panel').hidden = format !== 'qui_suis_je';
  byId('clues').replaceChildren();
  updateClueButton();
  byId('previous').disabled = index === 0;
  byId('next').textContent = index === deck.length - 1 ? 'Terminer' : 'Suivante';
  setReveal(false);
  byId('play').querySelector('.question-card').scrollTop = 0;
  byId('solution').scrollTop = 0;
  window.scrollTo(0, 0);
  byId('question').focus({ preventScroll: true });
}

function initializeFullscreen() {
  const play = byId('play');
  const button = byId('fullscreen');
  if (!document.fullscreenEnabled || !play.requestFullscreen) return;

  button.hidden = false;
  document.addEventListener('fullscreenchange', () => {
    button.textContent = document.fullscreenElement === play ? 'Réduire' : 'Plein écran';
  });
  button.onclick = async () => {
    try {
      if (document.fullscreenElement === play) {
        await document.exitFullscreen();
      } else {
        await play.requestFullscreen();
      }
    } catch {
      // The focused quiz view also fits the available browser viewport.
    }
  };
}

function updateClueButton() {
  const total = deck[index].clues?.length ?? 0;
  const shown = byId('clues').childElementCount;
  byId('next-clue').disabled = shown >= total;
  byId('next-clue').textContent = shown >= total ? 'Tous les indices sont affichés' : `Afficher l’indice ${shown + 1} / ${total}`;
}

function setReveal(visible) {
  const card = deck[index];
  const format = card.format ?? 'qcm';
  const answer = answerText(card);
  const answerIndex = format === 'qcm' ? letters.indexOf(card.correct) : card.options.indexOf(answer);
  const explanation = card.explanation ?? bank.find((entry) =>
    entry.question === card.question && entry.theme === card.theme && answerText(entry) === answer
  )?.explanation;
  byId('answers').children[answerIndex]?.classList.toggle('correct', visible);
  byId('solution').hidden = !visible;
  const answerLabel = format === 'qcm' ? `${card.correct} · ${answer}` : answer;
  byId('correct-answer').textContent = visible ? `Bonne réponse · ${answerLabel}` : '';
  byId('explanation').hidden = !visible || !explanation;
  byId('explanation-text').textContent = visible && explanation ? explanation : '';
  byId('reveal').textContent = visible ? 'Masquer la réponse' : 'Afficher la réponse';
  byId('reveal').setAttribute('aria-expanded', String(visible));
}

function fillChoices(id, values, labels = {}) {
  for (const value of values) {
    const label = document.createElement('label');
    const input = document.createElement('input');
    input.type = 'checkbox';
    input.value = value;
    label.append(input, document.createTextNode(labels[value] ?? value));
    byId(id).append(label);
  }
}

const selected = (id) => Array.from(byId(id).querySelectorAll('input:checked'), (input) => input.value);
const matching = () => filterBank(bank, selected('themes'), selected('ages'), selected('formats'));
const quickMatching = () => filterBank(bank, [], byId('quick-age').value ? [byId('quick-age').value] : []);
const questionCount = (count) => `${count} question${count === 1 ? '' : 's'}`;

function updateAvailability() {
  const count = matching().length;
  const quantity = byId('quantity');
  quantity.max = count || 1;
  if (count && quantity.valueAsNumber > count) quantity.value = count;
  byId('availability').textContent = count ? `${questionCount(count)} selon tes filtres.` : 'Aucune question avec ces filtres. Essaie une autre sélection.';
  byId('generate').disabled = count === 0;
}

function updateQuick() {
  const count = Math.min(10, quickMatching().length);
  byId('quick-count').textContent = count < 10 ? `${questionCount(count)} pour cette tranche d’âge.` : '';
  byId('quick').disabled = count === 0;
}

function installBank(source) {
  bank = readBank(source);
  const themes = [...new Set(bank.map((entry) => entry.theme))].sort((a, b) => a.localeCompare(b, 'fr'));
  const ages = [...new Set(bank.flatMap((entry) => entry.ages))].sort((a, b) => a.localeCompare(b, 'fr', { numeric: true }));
  byId('themes').replaceChildren();
  byId('ages').replaceChildren();
  byId('formats').replaceChildren();
  fillChoices('themes', themes);
  fillChoices('ages', ages);
  fillChoices('formats', Object.keys(formatLabels).filter((format) => bank.some((card) => card.format === format)), formatLabels);
  byId('quick-age').replaceChildren(new Option('Tous les âges', ''), ...ages.map((age) => new Option(age)));
  byId('quick-age').disabled = false;
  byId('prepare').disabled = false;
  byId('bank-count').textContent = `${questionCount(bank.length)} en banque`;
  byId('load-status').hidden = true;
  updateQuick();
  updateAvailability();
}

async function loadBank() {
  try {
    if (location.protocol === 'file:') {
      byId('local-import').hidden = false;
      byId('csv-file').onchange = async (event) => {
        const file = event.target.files[0];
        if (!file) return;
        try {
          installBank(await file.text());
          byId('import-status').textContent = `${questionCount(bank.length)} chargées depuis le fichier.`;
        } catch (error) {
          byId('import-status').textContent = error.message;
        } finally {
          event.target.value = '';
        }
      };
      if (typeof bundledQuestions !== 'string') throw new Error('Sélectionne le fichier questions.csv ci-dessous.');
      installBank(bundledQuestions);
      return;
    }
    const response = await fetch('./questions.csv', { cache: 'no-cache', signal: AbortSignal.timeout(10000) });
    if (!response.ok) throw new Error('Le fichier questions.csv est inaccessible.');
    installBank(await response.text());
  } catch (error) {
    byId('load-status').textContent = `Impossible de charger la banque de questions. ${error.message}`;
  }
}

async function enableOffline() {
  if (!('serviceWorker' in navigator) || location.protocol === 'file:') return;
  const status = byId('offline-status');
  try {
    await navigator.serviceWorker.register('./sw.js');
    await navigator.serviceWorker.ready;
    const updateStatus = () => {
      status.textContent = navigator.onLine
        ? 'Prêt pour une animation hors connexion sur cet appareil.'
        : 'Hors connexion · Tu peux utiliser les questions sur cet appareil.';
    };
    updateStatus();
    window.addEventListener('online', updateStatus);
    window.addEventListener('offline', updateStatus);
  } catch {
    // The quiz remains usable online if offline storage is unavailable.
  }
}

function initialize() {
  try {
    const stored = JSON.parse(localStorage.getItem(storageKey));
    if (Array.isArray(stored) && stored.length && stored.every(validQuestion)) savedDeck = stored;
  } catch {
    // Saving is optional when storage is disabled.
  }
  byId('saved').hidden = !savedDeck.length;
  byId('saved').onclick = () => start(savedDeck);
  byId('quick-age').onchange = updateQuick;
  byId('quick').onclick = () => start(draw(quickMatching(), 10));
  byId('prepare').onclick = () => show('setup');
  byId('filters').onchange = updateAvailability;
  byId('filters').onsubmit = (event) => {
    event.preventDefault();
    start(draw(matching(), byId('quantity').valueAsNumber), true);
  };
  byId('reveal').onclick = () => setReveal(byId('solution').hidden);
  byId('next-clue').onclick = () => {
    const clues = byId('clues');
    const clue = document.createElement('li');
    clue.textContent = deck[index].clues[clues.childElementCount];
    clues.append(clue);
    updateClueButton();
  };
  byId('previous').onclick = () => {
    index--;
    renderCard();
  };
  byId('next').onclick = () => {
    if (index + 1 < deck.length) {
      index++;
      renderCard();
    } else {
      byId('summary').textContent = `${questionCount(deck.length)} dans ce quiz.`;
      show('done');
    }
  };
  byId('review').onclick = () => start(deck, prepared);
  byId('quit').onclick = () => show('home', byId('quick'));
  byId('save').onclick = () => {
    try {
      localStorage.setItem(storageKey, JSON.stringify(deck));
      savedDeck = deck;
      byId('saved').hidden = false;
      byId('save-status').textContent = 'Quiz enregistré. Retrouve-le depuis l’accueil sur cet appareil.';
    } catch {
      byId('save-status').textContent = 'Le navigateur n’a pas pu enregistrer ce quiz.';
    }
  };
  for (const button of document.querySelectorAll('[data-home]')) {
    button.onclick = () => show('home', byId('prepare'));
  }
  initializeFullscreen();
  loadBank();
  enableOffline();
}

if (typeof document !== 'undefined') initialize();
