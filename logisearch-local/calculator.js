'use strict';
// Reference ranges and distance adjustments adapted from LogiSearch's CostCalculator.
const modes = {
  tierra: {
    ftl: ['Camión completo', .8, 2.5, 'EUR', 'camiones', (d) => d],
    ltl: ['Carga parcial', 30, 90, 'EUR', 'palés', (d) => clamp(d / 3000, .7, 1.5)],
    express: ['Camión exprés', 1.5, 4, 'EUR', 'camiones', (d) => d],
  },
  mar: {
    '20ft': ['Contenedor de 20 pies', 800, 3500, 'USD', 'contenedores', (d) => clamp(d / 10000, .7, 1.5)],
    '40ft': ['Contenedor de 40 pies', 1200, 5500, 'USD', 'contenedores', (d) => clamp(d / 10000, .7, 1.5)],
    '40hc': ['Contenedor de 40 pies High Cube', 1400, 6000, 'USD', 'contenedores', (d) => clamp(d / 10000, .7, 1.5)],
    lcl: ['Grupaje', 35, 120, 'USD', 'm³', (d) => clamp(d / 10000, .8, 1.4)],
  },
  aire: {
    general: ['Carga general', 2.5, 8, 'USD', 'kg', (d) => clamp(d / 5000, .8, 1.6)],
    express: ['Carga exprés', 5, 15, 'USD', 'kg', (d) => clamp(d / 5000, .8, 1.6)],
    pallet: ['Carga por palé', 200, 800, 'USD', 'palés', (d) => clamp(d / 3000, .7, 1.5)],
  },
};
const surcharge = { tierra: .055, mar: .175, aire: .165 };
function clamp(value, min, max) { return Math.min(max, Math.max(min, value)); }
const volume = document.getElementById('volume');
const freight = document.getElementById('freight');
const volumeOutput = document.getElementById('volume-output');
const freightOutput = document.getElementById('freight-output');
const mode = freight.elements.namedItem('mode');
const kind = freight.elements.namedItem('kind');
const number = (form, key) => form.elements.namedItem(key).valueAsNumber;
const numberFormat = new Intl.NumberFormat('es-ES', { maximumSignificantDigits: 8 });
function refreshQuantity() {
  const [, , , , unit] = modes[mode.value][kind.value];
  document.getElementById('quantity-label').textContent = 'Cantidad (' + unit + ')';
  const q = freight.elements.namedItem('quantity');
  const whole = unit === 'camiones' || unit === 'contenedores' || unit === 'palés';
  q.min = whole ? '1' : '.01';
  q.step = whole ? '1' : 'any';
  freightOutput.textContent = '';
}
function refreshKinds() {
  kind.replaceChildren(...Object.entries(modes[mode.value]).map(([value, [label]]) => new Option(label, value)));
  refreshQuantity();
}
mode.addEventListener('change', refreshKinds);
kind.addEventListener('change', refreshQuantity);
volume.addEventListener('input', () => { volumeOutput.textContent = ''; });
freight.addEventListener('input', () => { freightOutput.textContent = ''; });
volume.addEventListener('submit', (event) => {
  event.preventDefault();
  if (!volume.reportValidity()) return;
  const per = number(volume, 'length') * number(volume, 'width') * number(volume, 'height') / 1e6;
  volumeOutput.textContent = numberFormat.format(per * number(volume, 'count')) + ' m³ en total · ' + numberFormat.format(per) + ' m³ por bulto';
});
freight.addEventListener('submit', (event) => {
  event.preventDefault();
  if (!freight.reportValidity()) return;
  const [, min, max, currency, , factor] = modes[mode.value][kind.value];
  const multiplier = number(freight, 'quantity') * factor(number(freight, 'distance')) * (1 + surcharge[mode.value]);
  const fmt = new Intl.NumberFormat('es-ES', { style: 'currency', currency, maximumFractionDigits: 2 });
  freightOutput.textContent = fmt.format(min * multiplier) + ' a ' + fmt.format(max * multiplier) + ' (' + currency + ')';
});
refreshKinds();
