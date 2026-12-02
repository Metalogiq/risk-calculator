// Reads and checks the inputs, runs the simulation and shows the results.

const byId = (id) => document.getElementById(id);

// Amounts use Danish notation: 1.000.000 or 1000000, with a comma for decimals.
function parseDanish(text) {
  if (!/^(\d+|\d{1,3}(\.\d{3})+)(,\d+)?$/.test(text)) return NaN;
  return Number(text.replace(/\./g, '').replace(',', '.'));
}

// Frequency needs no thousands separator, so both 0,2 and 0.2 are accepted.
function parseFrequency(text) {
  return /^\d+([.,]\d+)?$/.test(text) ? Number(text.replace(',', '.')) : NaN;
}

function readInputs() {
  const text = (id) => byId(id).value.trim();
  const values = {
    frequency: parseFrequency(text('frequency')),
    minimum: parseDanish(text('minimum')),
    maximum: parseDanish(text('maximum')),
    samples: parseDanish(text('samples')),
  };
  const amountHelp = 'Enter an amount such as 1.000.000, with a comma for decimals.';
  const errors = { frequency: '', minimum: '', maximum: '', samples: '' };

  if (!(values.frequency > 0 && values.frequency <= 100)) {
    errors.frequency = 'Enter a number above 0 and up to 100.';
  }
  if (Number.isNaN(values.minimum)) errors.minimum = amountHelp;
  else if (values.minimum <= 0) errors.minimum = 'The minimum must be above 0.';
  if (Number.isNaN(values.maximum)) errors.maximum = amountHelp;
  else if (values.maximum <= values.minimum) errors.maximum = 'The maximum must be above the minimum.';
  if (!(Number.isInteger(values.samples) && values.samples >= 1000 && values.samples <= 1000000)) {
    errors.samples = 'Enter a whole number from 1.000 to 1.000.000.';
  }
  return { values, errors };
}

function showErrors(errors) {
  for (const [id, message] of Object.entries(errors)) {
    byId(`${id}-error`).textContent = message;
    byId(id).setAttribute('aria-invalid', String(message !== ''));
  }
  const firstInvalid = Object.keys(errors).find((id) => errors[id]);
  if (firstInvalid) byId(firstInvalid).focus();
  return firstInvalid !== undefined;
}

let lastResult = null;

function showResult(values, result) {
  lastResult = result;
  const decimals = new Intl.NumberFormat('da-DK', { maximumFractionDigits: 20 });
  byId('run-inputs').textContent =
    `Frequency ${decimals.format(values.frequency)} · Minimum ${formatKroner(values.minimum)} · ` +
    `Maximum ${formatKroner(values.maximum)} · Samples ${kroner.format(values.samples)}`;
  byId('output').hidden = false;
  drawChart(byId('chart'), result);
  byId('bins').replaceChildren(...(result.axisMax > 0 ? result.bars : []).map((bar) => {
    const row = document.createElement('tr');
    for (const cell of [formatKroner(bar.from), formatKroner(bar.to), formatShare(bar.share, 3)]) {
      row.insertCell().textContent = cell;
    }
    return row;
  }));
}

byId('inputs').addEventListener('submit', async (event) => {
  event.preventDefault();
  const { values, errors } = readInputs();
  if (showErrors(errors)) return;

  const status = byId('status');
  byId('calculate').disabled = true;
  byId('output').classList.add('busy');
  status.textContent = 'Calculating…';
  try {
    const result = await simulate(values, (share) => {
      status.textContent = `Calculating… ${formatShare(share, 0)}`;
    });
    status.textContent = '';
    if (Number.isFinite(result.average) && Number.isFinite(result.axisMax)) {
      showResult(values, result);
    } else {
      showErrors({ ...errors, maximum: 'The amounts are too large to calculate.' });
    }
  } finally {
    byId('calculate').disabled = false;
    byId('output').classList.remove('busy');
  }
});

window.addEventListener('resize', () => {
  if (lastResult) drawChart(byId('chart'), lastResult);
});
