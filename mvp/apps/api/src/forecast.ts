/** Single Exponential Smoothing: F1 = A1, F(t+1) = α·A(t) + (1−α)·F(t). */

export const MINIMUM_FORECAST_MONTHS = 3;
export const ALPHA_CANDIDATES = [0.1, 0.2, 0.3, 0.4, 0.5, 0.6, 0.7, 0.8, 0.9];

export interface SmoothingResult {
  alpha: number;
  fitted: number[];
  /** Prakiraan satu periode setelah data terakhir. */
  forecast: number;
  mae: number;
  mse: number;
  /** Persen. Null bila semua nilai aktual sejak periode 2 bernilai 0. */
  mape: number | null;
}

export function singleExponentialSmoothing(actuals: number[], alpha: number): SmoothingResult {
  if (actuals.length < 2) throw new Error('SES membutuhkan minimal dua periode.');
  if (!(alpha > 0 && alpha < 1)) throw new Error('Alpha harus di antara 0 dan 1.');

  const fitted = [actuals[0]];
  for (let period = 0; period < actuals.length; period += 1) {
    fitted.push(alpha * actuals[period] + (1 - alpha) * fitted[period]);
  }
  const forecast = fitted.pop()!;

  // Periode 1 tidak dihitung karena F1 = A1 selalu menghasilkan galat 0.
  const errors = actuals.slice(1).map((actual, index) => ({ actual, error: actual - fitted[index + 1] }));
  const percentages = errors.filter(({ actual }) => actual !== 0).map(({ actual, error }) => Math.abs(error / actual) * 100);
  return {
    alpha, fitted, forecast,
    mae: mean(errors.map(({ error }) => Math.abs(error))),
    mse: mean(errors.map(({ error }) => error ** 2)),
    mape: percentages.length ? mean(percentages) : null,
  };
}

/** Grid search α 0,1–0,9 dengan MSE terkecil; bila seri, α terkecil dipilih. */
export function optimizeAlpha(actuals: number[]): SmoothingResult {
  return ALPHA_CANDIDATES
    .map((alpha) => singleExponentialSmoothing(actuals, alpha))
    .reduce((best, candidate) => (candidate.mse < best.mse ? candidate : best));
}

export interface MonthlyActual { month: string; qtySold: number }

export function buildBeverageForecast(entries: MonthlyActual[], alpha: number | 'auto') {
  const sorted = [...entries].sort((a, b) => a.month.localeCompare(b.month));
  const missingMonths = findMissingMonths(sorted.map((entry) => entry.month));
  const base = {
    method: 'SINGLE_EXPONENTIAL_SMOOTHING' as const,
    alphaMode: alpha === 'auto' ? 'auto' as const : 'manual' as const,
    minimumMonths: MINIMUM_FORECAST_MONTHS,
    missingMonths,
  };
  if (sorted.length < MINIMUM_FORECAST_MONTHS) {
    return {
      ...base, ready: false, alpha: null, nextMonth: null, forecast: null, mae: null, mse: null, mape: null,
      history: sorted.map((entry) => ({ month: entry.month, actual: entry.qtySold, fitted: null })),
    };
  }
  const actuals = sorted.map((entry) => entry.qtySold);
  const result = alpha === 'auto' ? optimizeAlpha(actuals) : singleExponentialSmoothing(actuals, alpha);
  return {
    ...base, ready: true, alpha: result.alpha,
    nextMonth: addMonths(sorted.at(-1)!.month, 1),
    forecast: round2(result.forecast), mae: round2(result.mae), mse: round2(result.mse),
    mape: result.mape === null ? null : round2(result.mape),
    history: sorted.map((entry, index) => ({ month: entry.month, actual: entry.qtySold, fitted: round2(result.fitted[index]) })),
  };
}

export function addMonths(month: string, amount: number) {
  const index = monthIndex(month) + amount;
  return `${Math.floor(index / 12)}-${String((index % 12) + 1).padStart(2, '0')}`;
}

/** Bulan kosong di antara data pertama dan terakhir. `months` harus sudah urut. */
export function findMissingMonths(months: string[]) {
  const missing: string[] = [];
  for (let index = 1; index < months.length; index += 1) {
    for (let next = addMonths(months[index - 1], 1); next < months[index]; next = addMonths(next, 1)) missing.push(next);
  }
  return missing;
}

const monthIndex = (month: string) => Number(month.slice(0, 4)) * 12 + Number(month.slice(5, 7)) - 1;
const mean = (values: number[]) => values.reduce((sum, value) => sum + value, 0) / values.length;
const round2 = (value: number) => Math.round(value * 100) / 100;
