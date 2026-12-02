# Risk Calculator

A hosted web app where a risk analyst enters one risk and sees its annual loss distribution, estimated by Monte Carlo simulation. Anyone with the link can open it.

## Terms

- **Frequency**: the expected number of events per year, as a decimal. 0.2 means once every 5 years on average; 3 means three times a year. _Avoid_: probability, likelihood as a percentage.
- **Event loss**: the loss in DKK from one event.
- **Annual loss**: the sum of all event losses in one simulated year.
- **Sample**: one simulated year.
- **Loss year**: a sample with at least one event.
- **No-loss year**: a sample without events. Its annual loss is 0 DKK.
- **Fractile**: the value that a given percentage of results fall at or below.
- **Median (P50)**: the 50% fractile of annual loss over all samples.
- **Average**: the arithmetic average of annual loss over all samples. _Avoid_: mean.
- **P90**: the 90% fractile of annual loss over all samples. A single value. _Avoid_: 90% interval.

## Inputs

| Input | Meaning | Rule |
|---|---|---|
| Frequency | Expected events per year | Above 0, up to 100 |
| Minimum | 5% fractile of the event loss, in DKK | Above 0 |
| Maximum | 95% fractile of the event loss, in DKK | Above the minimum |
| Samples | Number of simulated years | Whole number from 1,000 to 1,000,000; default 100,000 |

Invalid input is rejected with a message beside the field.

Minimum and maximum are not hard limits: 10% of event losses fall outside them.

## Calculation

1. Event loss is log-normal, with:
   - μ = (ln min + ln max) / 2
   - σ = (ln max − ln min) / (2 × 1.645)
2. For each sample, draw an event count from Poisson(frequency).
3. Draw one independent event loss per event and add them up to get the annual loss.

Assumptions: events occur independently, and frequency is unrelated to loss size.

A "Calculate" button starts the simulation. Each run uses fresh random numbers, so the same inputs give slightly different results.

## Results window

**Histogram**
- 50 bars (fixed), covering loss years only.
- Bar heights are percentages of all samples.
- Linear axis from 0 DKK to the 99% fractile of the loss years. The percentage of samples beyond it is noted on the plot.

**Printed on the plot**
- Median (P50), average and P90, calculated over all samples, including those beyond the axis.
- The share of no-loss years.

**Expected behaviour for rare risks** (not errors)
- The median is 0 DKK when frequency is below about 0.69.
- P90 is 0 DKK when frequency is below about 0.105.

## Technical

- Plain HTML, CSS and JavaScript. No chart library and no build step.
- Hosted on GitHub Pages.
- The simulation runs in the browser. Nothing is stored or sent, and a page reload clears everything.
- English text with Danish number formatting, e.g. `1.000.000 kr.`. Amounts are shown in whole kroner.

## Out of scope for the first version

- Several risks, comparisons or portfolios
- Saved results
- Export (PDF, image, Excel)
- Currencies other than DKK
- Distributions other than log-normal
- Repeatable results from a fixed seed
- The effect of risk-reducing measures
