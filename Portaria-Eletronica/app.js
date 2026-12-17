const keypad = document.querySelector('#keypad');
const lcdLineOne = document.querySelector('#lcdLineOne');
const lcdLineTwo = document.querySelector('#lcdLineTwo');
const lcdCursor = document.querySelector('#lcdCursor');
const gateVisual = document.querySelector('#gateVisual');
const gateStatus = document.querySelector('#gateStatus');
const gateTitle = document.querySelector('#gateTitle');
const gateDescription = document.querySelector('#gateDescription');
const gateButton = document.querySelector('#gateButton');
const redLed = document.querySelector('#redLed');
const greenLed = document.querySelector('#greenLed');
const redLedState = document.querySelector('#redLedState');
const greenLedState = document.querySelector('#greenLedState');
const buzzerButton = document.querySelector('#buzzerButton');
const buzzerState = document.querySelector('#buzzerState');
const serialConsole = document.querySelector('#serialConsole');
const activityList = document.querySelector('#activityList');
const toast = document.querySelector('#toast');

const authorizedCodes = ['3912'];
const maxCodeLength = 8;
let input = '';
let gateOpen = false;
let buzzerOn = false;
let toastTimeout;
let gateCloseTimeout;

function now() {
  return new Date().toLocaleTimeString('pt-BR', {
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
  });
}

function serial(message, direction = 'TX') {
  const entry = document.createElement('div');
  entry.className = 'serial-entry';
  const time = document.createElement('time');
  time.textContent = `${now()}.${String(Date.now() % 1000).padStart(3, '0')}`;
  const tag = document.createElement('span');
  tag.className = direction === 'RX' ? 'serial-rx' : 'serial-tx';
  tag.textContent = direction;
  const code = document.createElement('code');
  code.textContent = message;
  entry.append(time, tag, code);
  serialConsole.prepend(entry);
  while (serialConsole.children.length > 30) serialConsole.lastElementChild.remove();
}

function notify(message) {
  toast.textContent = message;
  toast.classList.add('visible');
  clearTimeout(toastTimeout);
  toastTimeout = setTimeout(() => toast.classList.remove('visible'), 3000);
}

function setLcd(lineOne, lineTwo, showCursor = false) {
  lcdLineOne.textContent = lineOne;
  lcdLineTwo.textContent = lineTwo;
  lcdCursor.textContent = showCursor ? '›' : '';
}

function setGate(open, reason = 'comando manual') {
  clearTimeout(gateCloseTimeout);
  gateOpen = open;
  gateVisual.classList.toggle('open', open);
  gateStatus.textContent = open ? 'LIBERADA' : 'FECHADA';
  gateTitle.textContent = open ? 'Acesso liberado' : 'Acesso protegido';
  gateDescription.textContent = open
    ? 'Portão liberado por alguns instantes. O fechamento é automático.'
    : 'O portão está fechado e o acesso está sendo monitorado.';
  gateButton.innerHTML = open ? '<span>⌑</span> Fechar portão' : '<span>↗</span> Liberar portão';
  gateButton.classList.toggle('button-primary', !open);
  gateButton.classList.toggle('button-outline', open);
  redLed.classList.toggle('inactive', open);
  greenLed.classList.toggle('active', open);
  redLedState.textContent = open ? 'Desligado' : 'Ligado · bloqueado';
  greenLedState.textContent = open ? 'Ligado · acesso liberado' : 'Desligado';
  document.querySelector('#circuitRedLed').classList.toggle('active', !open);
  document.querySelector('#circuitGreenLed').classList.toggle('active', open);
  serial(`PORTAO: ${open ? 'liberar' : 'fechar'} · motivo: ${reason}`);
  serial(`LED_VERDE: ${open ? 'ligado' : 'desligado'} · LED_VERMELHO: ${open ? 'desligado' : 'ligado'}`);
  if (open) {
    setLcd('BEM-VINDO,', 'Fernando!', false);
    gateCloseTimeout = setTimeout(() => {
      if (gateOpen) setGate(false, 'fechamento automático');
    }, 8000);
  } else {
    setLcd('PORTARIA FECHADA', 'Digite sua senha', true);
  }
}

function addActivity(approved) {
  const row = document.createElement('div');
  row.className = 'activity-row';
  const symbol = document.createElement('span');
  symbol.className = `activity-symbol ${approved ? 'approved-symbol' : 'denied-symbol'}`;
  symbol.textContent = approved ? '↗' : '×';
  const copy = document.createElement('span');
  copy.className = 'activity-copy';
  const title = document.createElement('strong');
  title.textContent = approved ? 'Acesso liberado' : 'Tentativa não autorizada';
  const subtitle = document.createElement('small');
  subtitle.textContent = 'Morador · Portão social';
  copy.append(title, subtitle);
  const method = document.createElement('span');
  method.className = 'activity-method';
  method.textContent = 'Senha';
  const time = document.createElement('time');
  time.textContent = now();
  const status = document.createElement('span');
  status.className = `activity-status ${approved ? 'approved' : 'denied'}`;
  status.textContent = approved ? 'Autorizado' : 'Negado';
  row.append(symbol, copy, method, time, status);
  activityList.prepend(row);
  while (activityList.children.length > 4) activityList.lastElementChild.remove();
}

function setBuzzer(enabled, reason = 'comando manual') {
  buzzerOn = enabled;
  buzzerButton.setAttribute('aria-pressed', String(enabled));
  buzzerState.textContent = enabled ? 'Ativado' : 'Em silêncio';
  document.querySelector('#circuitBuzzer').classList.toggle('active', enabled);
  serial(`BUZZER: ${enabled ? 'acionado' : 'silenciado'} · motivo: ${reason}`);
}

function confirmAccess() {
  if (!input) {
    setLcd('DIGITE SUA SENHA', 'Use o teclado abaixo', true);
    notify('Digite uma senha antes de confirmar.');
    return;
  }
  const valid = authorizedCodes.includes(input);
  serial(`ACESSO: senha ${valid ? 'válida · autorizado' : 'inválida · negado'}`, 'RX');
  serial('TECLADO: tecla pressionada [#]', 'RX');
  addActivity(valid);
  input = '';
  if (valid) {
    document.querySelector('#accessCount').innerHTML = `${Number(document.querySelector('#accessCount').textContent.match(/\d+/)[0]) + 1} <span class="metric-trend">↑ 12%</span>`;
    setBuzzer(false, 'confirmação de acesso');
    setGate(true, 'senha autorizada');
    notify('Bem-vindo, Fernando! Acesso autorizado.');
  } else {
    const deniedCount = document.querySelector('#deniedCount');
    const nextCount = Number(deniedCount.textContent.match(/\d+/)[0]) + 1;
    deniedCount.innerHTML = `${String(nextCount).padStart(2, '0')} <span class="metric-caption">hoje</span>`;
    setLcd('SENHA INCORRETA', 'Tente novamente', false);
    setBuzzer(true, 'tentativa não autorizada');
    setTimeout(() => setBuzzer(false, 'fim do alerta'), 1800);
    notify('Senha incorreta. A tentativa foi registrada.');
    setTimeout(() => {
      if (!gateOpen) setLcd('PORTARIA FECHADA', 'Digite sua senha', true);
    }, 2000);
  }
}

function handleKey(key) {
  if (key === '*') {
    serial(`TECLADO: tecla pressionada [${key}]`, 'RX');
    input = input.slice(0, -1);
    setLcd('PORTARIA FECHADA', input ? '•'.repeat(input.length) : 'Digite sua senha', true);
  } else if (key === '#') {
    confirmAccess();
  } else if (/^\d$/.test(key) && input.length < maxCodeLength) {
    serial(`TECLADO: tecla pressionada [${key}]`, 'RX');
    input += key;
    setLcd('DIGITE SUA SENHA', '•'.repeat(input.length), true);
  } else if (key === 'A') {
    serial(`TECLADO: tecla pressionada [${key}]`, 'RX');
    input = '';
    setLcd('MODO ADMINISTRADOR', 'Apto para configuração', true);
    notify('Modo administrador simulado. Configure o teclado físico para integrar.');
  }
}

keypad.addEventListener('click', (event) => {
  const button = event.target.closest('button[data-key]');
  if (button) handleKey(button.dataset.key);
});

document.addEventListener('keydown', (event) => {
  if (/^\d$/.test(event.key) || ['*', '#', 'Enter', 'Backspace', 'a', 'A'].includes(event.key)) {
    event.preventDefault();
    const key = event.key === 'Enter' ? '#' : event.key === 'Backspace' ? '*' : event.key.toUpperCase();
    handleKey(key);
    const button = keypad.querySelector(`[data-key="${key}"]`);
    if (button) {
      button.classList.add('key-pressed');
      setTimeout(() => button.classList.remove('key-pressed'), 120);
    }
  }
});

gateButton.addEventListener('click', () => {
  setGate(!gateOpen, 'comando manual do painel');
  notify(gateOpen ? 'Portão liberado pelo painel.' : 'Portão fechado pelo painel.');
});

document.querySelector('#quickOpenButton').addEventListener('click', () => {
  setGate(true, 'comando remoto pelo painel');
  notify('Comando enviado. Portão liberado.');
  document.querySelector('#central-de-acesso').scrollIntoView({ behavior: 'smooth', block: 'center' });
});

buzzerButton.addEventListener('click', () => {
  setBuzzer(!buzzerOn);
  notify(buzzerOn ? 'Buzzer ativado.' : 'Buzzer silenciado.');
});

document.querySelector('#refreshButton').addEventListener('click', (event) => {
  const button = event.currentTarget;
  button.querySelector('.refresh-icon').classList.add('is-spinning');
  serial('SISTEMA: solicitação de atualização de status', 'RX');
  setTimeout(() => {
    button.querySelector('.refresh-icon').classList.remove('is-spinning');
    document.querySelector('#lastSync').textContent = 'agora mesmo';
    serial('SISTEMA: status atualizado · todos os dispositivos online', 'RX');
    notify('Status atualizado. Todos os dispositivos estão online.');
  }, 450);
});

document.querySelector('#clearLogButton').addEventListener('click', () => {
  serialConsole.replaceChildren();
  serial('SISTEMA: registro limpo pelo operador', 'RX');
});

document.querySelector('.notification-button').addEventListener('click', () => {
  notify('Nenhum alerta novo. Seu sistema está protegido.');
});

setInterval(() => {
  const sync = document.querySelector('#lastSync');
  if (sync.textContent === 'agora mesmo') sync.textContent = 'há alguns segundos';
}, 5000);
