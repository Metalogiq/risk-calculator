// Draws the histogram as SVG.

const kroner = new Intl.NumberFormat('da-DK', { maximumFractionDigits: 0 });
const formatKroner = (value) => `${kroner.format(value)} kr.`;
const formatShare = (share, digits = 2) =>
  new Intl.NumberFormat('da-DK', { style: 'percent', maximumFractionDigits: digits }).format(share);

function svgElement(parent, name, attributes, text) {
  const element = document.createElementNS('http://www.w3.org/2000/svg', name);
  for (const [key, value] of Object.entries(attributes)) element.setAttribute(key, value);
  if (text !== undefined) element.textContent = text;
  parent.append(element);
  return element;
}

// 1, 2 or 5 times a power of ten, giving at most about `count` steps.
function niceStep(max, count) {
  const raw = max / count;
  const power = 10 ** Math.floor(Math.log10(raw));
  return power * [1, 2, 5, 10].find((m) => m * power >= raw * 0.999);
}

function drawChart(container, result) {
  container.replaceChildren();
  const width = Math.max(300, container.clientWidth);
  const left = 64;
  const right = width - 48;
  const top = 136;
  const bottom = top + 280;
  const svg = svgElement(container, 'svg', {
    viewBox: `0 0 ${width} ${bottom + 48}`,
    role: 'img',
    tabindex: 0,
    'aria-label':
      `Histogram of annual loss. Median ${formatKroner(result.median)}, average ${formatKroner(result.average)}, ` +
      `P90 ${formatKroner(result.p90)}, no-loss years ${formatShare(result.noLossShare)}. ` +
      'Use the arrow keys to read the bars.',
  });

  svgElement(svg, 'text', { x: left, y: 14, class: 'stat' }, `No-loss years: ${formatShare(result.noLossShare)}`);
  svgElement(svg, 'text', { x: left, y: 32 }, `Beyond the axis: ${formatShare(result.beyondShare)} of samples`);

  const hasBars = result.axisMax > 0;
  const x = (value) => left + (hasBars ? value / result.axisMax : 0) * (right - left);

  if (hasBars) {
    const maxShare = Math.max(...result.bars.map((bar) => bar.share));
    const yStep = niceStep(maxShare, 5);
    const yTicks = Math.ceil(maxShare / yStep - 1e-9);
    const y = (share) => bottom - (share / (yTicks * yStep)) * (bottom - top);
    const yDigits = Math.max(0, -Math.floor(Math.log10(yStep * 100) + 1e-9));
    for (let i = 0; i <= yTicks; i++) {
      const lineY = y(i * yStep);
      svgElement(svg, 'line', { x1: left, x2: right, y1: lineY, y2: lineY, class: 'grid' });
      svgElement(svg, 'text', { x: left - 8, y: lineY + 4, 'text-anchor': 'end' }, formatShare(i * yStep, yDigits));
    }

    const xStep = Math.max(1, niceStep(result.axisMax, Math.max(2, Math.floor((right - left) / 110))));
    for (let value = 0; value <= result.axisMax; value += xStep) {
      svgElement(svg, 'line', { x1: x(value), x2: x(value), y1: bottom, y2: bottom + 5, class: 'axis' });
      svgElement(svg, 'text', { x: x(value), y: bottom + 18, 'text-anchor': 'middle' }, kroner.format(value));
    }

    drawBars(container, svg, result.bars, { left, right, bottom, y, top });
  } else {
    svgElement(svg, 'text', { x: (left + right) / 2, y: (top + bottom) / 2, 'text-anchor': 'middle' },
      'No loss years were simulated. Try more samples.');
  }
  svgElement(svg, 'line', { x1: left, x2: right, y1: bottom, y2: bottom, class: 'axis' });
  svgElement(svg, 'text', { x: (left + right) / 2, y: bottom + 40, 'text-anchor': 'middle' }, 'Annual loss (DKK)');
  const middleY = (top + bottom) / 2;
  svgElement(svg, 'text', { x: 12, y: middleY, 'text-anchor': 'middle', transform: `rotate(-90 12 ${middleY})` }, 'Share of samples');

  drawStatistics(svg, result, { left, right, bottom, x });
}

// One row per statistic. Labels sit right of lines in the left half and left of
// lines in the right half; the row order keeps lines from running through labels.
function drawStatistics(svg, result, { left, right, bottom, x }) {
  const middle = (left + right) / 2;
  const statistics = [
    ['Median (P50)', result.median],
    ['Average', result.average],
    ['P90', result.p90],
  ].map(([name, value]) => {
    const onAxis = value <= result.axisMax;
    const lineX = onAxis ? x(value) : right;
    return { name, value, onAxis, lineX, flip: lineX > middle };
  }).sort((a, b) => a.flip - b.flip || (a.flip ? b.value - a.value : a.value - b.value));

  statistics.forEach(({ name, value, onAxis, lineX, flip }, row) => {
    const textY = 58 + row * 20;
    if (onAxis) {
      svgElement(svg, 'line', { x1: lineX, x2: lineX, y1: textY - 12, y2: bottom, class: 'marker' });
    }
    svgElement(svg, 'text', {
      x: lineX + (flip ? -6 : 6),
      y: textY,
      class: 'stat halo',
      'text-anchor': flip ? 'end' : 'start',
    }, `${name}: ${formatKroner(value)}${onAxis ? '' : ' (beyond the axis)'}`);
  });
}

function drawBars(container, svg, bars, { left, right, bottom, y, top }) {
  const slot = (right - left) / bars.length;
  const barWidth = slot - 2;
  const tooltip = document.createElement('div');
  tooltip.id = 'tooltip';
  tooltip.hidden = true;
  const tooltipShare = document.createElement('strong');
  const tooltipRange = document.createElement('span');
  tooltip.append(tooltipShare, tooltipRange);
  container.append(tooltip);

  let active = -1;
  const marks = bars.map((bar, i) => {
    const x0 = left + i * slot + 1;
    const x1 = x0 + barWidth;
    const barTop = y(bar.share);
    const r = Math.min(4, barWidth / 2, bottom - barTop);
    return svgElement(svg, 'path', {
      class: 'bar',
      d: `M${x0},${bottom}V${barTop + r}Q${x0},${barTop} ${x0 + r},${barTop}H${x1 - r}Q${x1},${barTop} ${x1},${barTop + r}V${bottom}Z`,
    });
  });

  function show(i) {
    if (marks[active]) marks[active].classList.remove('active');
    active = i;
    tooltip.hidden = i < 0;
    if (i < 0) return;
    marks[i].classList.add('active');
    tooltipShare.textContent = `${formatShare(bars[i].share, 3)} of samples`;
    tooltipRange.textContent = `${formatKroner(bars[i].from)} – ${formatKroner(bars[i].to)}`;
    const center = left + (i + 0.5) * slot;
    const limit = container.clientWidth - tooltip.offsetWidth;
    tooltip.style.left = `${Math.max(0, Math.min(limit, center - tooltip.offsetWidth / 2))}px`;
    tooltip.style.top = `${Math.max(top, y(bars[i].share) - tooltip.offsetHeight - 8)}px`;
  }

  bars.forEach((bar, i) => {
    const hit = svgElement(svg, 'rect', { x: left + i * slot, y: top, width: slot, height: bottom - top, class: 'hit' });
    hit.addEventListener('pointerenter', () => show(i));
  });
  svg.addEventListener('pointerleave', () => show(-1));
  svg.addEventListener('blur', () => show(-1));
  svg.addEventListener('keydown', (event) => {
    if (event.key === 'ArrowRight') show(Math.min(bars.length - 1, active + 1));
    else if (event.key === 'ArrowLeft') show(Math.max(0, active - 1));
    else if (event.key === 'Escape') show(-1);
    else return;
    event.preventDefault();
  });
}
