// Monte Carlo simulation of annual loss. No page access here.

const BAR_COUNT = 50;
const Z_95 = 1.645;

function logNormalParameters(minimum, maximum) {
  return {
    mu: (Math.log(minimum) + Math.log(maximum)) / 2,
    sigma: (Math.log(maximum) - Math.log(minimum)) / (2 * Z_95),
  };
}

// Cumulative Poisson probabilities, up to where further terms are negligible.
function poissonTable(frequency) {
  const cumulative = [];
  let term = Math.exp(-frequency);
  let sum = 0;
  for (let k = 0; k <= frequency || term > 1e-18; k++) {
    sum += term;
    cumulative.push(sum);
    term *= frequency / (k + 1);
  }
  return cumulative;
}

function drawEventCount(cumulative) {
  const u = Math.random();
  let low = 0;
  let high = cumulative.length - 1;
  while (low < high) {
    const middle = (low + high) >> 1;
    if (cumulative[middle] > u) high = middle;
    else low = middle + 1;
  }
  return low;
}

// Box-Muller. 1 - random() is never 0, so the logarithm is always finite.
function drawStandardNormal() {
  return Math.sqrt(-2 * Math.log(1 - Math.random())) * Math.cos(2 * Math.PI * Math.random());
}

// Works in short slices so the page stays responsive during long runs.
async function simulate({ frequency, minimum, maximum, samples }, onProgress) {
  const { mu, sigma } = logNormalParameters(minimum, maximum);
  const cumulative = poissonTable(frequency);
  const losses = new Float64Array(samples);
  let noLossYears = 0;
  let sliceStart = performance.now();

  for (let i = 0; i < samples; i++) {
    const events = drawEventCount(cumulative);
    if (events === 0) noLossYears++;
    let total = 0;
    for (let e = 0; e < events; e++) total += Math.exp(mu + sigma * drawStandardNormal());
    losses[i] = total;

    if (i % 256 === 0 && performance.now() - sliceStart > 50) {
      onProgress(i / samples);
      await new Promise((resolve) => setTimeout(resolve));
      sliceStart = performance.now();
    }
  }
  return summarise(losses, noLossYears);
}

// The smallest value that at least a share p of the sorted values fall at or below.
function fractile(sorted, p) {
  return sorted[Math.max(0, Math.ceil(p * sorted.length) - 1)];
}

function summarise(losses, noLossYears) {
  const samples = losses.length;
  losses.sort();
  let sum = 0;
  for (const loss of losses) sum += loss;

  // Sorted, so the no-loss years come first.
  const lossYears = losses.subarray(noLossYears);
  const axisMax = lossYears.length ? fractile(lossYears, 0.99) : 0;
  const counts = new Array(BAR_COUNT).fill(0);
  let beyond = 0;
  for (const loss of lossYears) {
    if (loss > axisMax) beyond++;
    else counts[Math.min(BAR_COUNT - 1, Math.floor((loss / axisMax) * BAR_COUNT))]++;
  }

  return {
    median: fractile(losses, 0.5),
    average: sum / samples,
    p90: fractile(losses, 0.9),
    noLossShare: noLossYears / samples,
    beyondShare: beyond / samples,
    axisMax,
    bars: counts.map((count, i) => ({
      from: (axisMax * i) / BAR_COUNT,
      to: (axisMax * (i + 1)) / BAR_COUNT,
      share: count / samples,
    })),
  };
}
