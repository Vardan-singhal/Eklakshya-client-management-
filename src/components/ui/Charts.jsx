'use client';

import {
  ArcElement,
  BarElement,
  CategoryScale,
  Chart as ChartJS,
  Filler,
  Legend,
  LinearScale,
  LineElement,
  PointElement,
  Tooltip,
} from 'chart.js';
import { Bar, Doughnut, Line } from 'react-chartjs-2';

ChartJS.register(CategoryScale, LinearScale, BarElement, PointElement, LineElement, ArcElement, Tooltip, Legend, Filler);

export const PALETTE = [
  '#D4AF37',
  '#1F1F1F',
  '#198754',
  '#0D6EFD',
  '#C08552',
  '#6C7A89',
  '#8FA98F',
  '#A76D5B',
  '#B8962E',
  '#D9C9A3',
];

const tooltipConfig = (extra = {}) => ({
  backgroundColor: '#171717',
  titleColor: '#FFFFFF',
  bodyColor: '#EFEFEC',
  borderColor: '#2E2E2E',
  borderWidth: 1,
  titleFont: { family: 'Inter, system-ui, sans-serif', size: 12, weight: '600' },
  bodyFont: { family: 'Inter, system-ui, sans-serif', size: 12 },
  padding: 11,
  cornerRadius: 8,
  displayColors: true,
  boxWidth: 9,
  boxHeight: 9,
  boxPadding: 5,
  ...extra,
});

const baseOptions = (extra = {}) => ({
  responsive: true,
  maintainAspectRatio: false,
  animation: { duration: 400 },
  plugins: {
    legend: { display: false },
    tooltip: tooltipConfig(),
  },
  ...extra,
});

const baseAxis = {
  grid: { color: '#F0F0EC', drawTicks: false },
  border: { display: false },
  ticks: { font: { family: 'Inter, system-ui, sans-serif', size: 11 }, color: '#82827C', maxTicksLimit: 6 },
};

export function BarChart({
  labels = [],
  datasets = [],
  stacked = false,
  horizontal = false,
  height = 260,
  formatValue,
  tickFormat,
}) {
  const hasAny = datasets.some((ds) => (ds.data || []).some((v) => Number(v) > 0));
  const data = {
    labels,
    datasets: datasets.map((ds, i) => ({
      backgroundColor: ds.backgroundColor || ds.colors || PALETTE[i % PALETTE.length],
      borderRadius: stacked ? 4 : 6,
      maxBarThickness: horizontal ? 22 : 28,
      ...ds,
    })),
  };

  const fmtTick = tickFormat || formatValue;
  const valueScale = {
    ...baseAxis,
    stacked,
    beginAtZero: true,
    ticks: {
      ...baseAxis.ticks,
      callback: (v) => (fmtTick ? fmtTick(v) : v),
    },
  };
  const categoryScale = {
    ...baseAxis,
    stacked,
    grid: { display: false },
    ticks: {
      ...baseAxis.ticks,
      autoSkip: !horizontal,
      maxRotation: 0,
      callback: function tickLabel(val) {
        const raw = this.getLabelForValue ? this.getLabelForValue(val) : labels[val] || val;
        const text = String(raw ?? '');
        if (horizontal && text.length > 21) return `${text.slice(0, 20)}…`;
        return text;
      },
    },
  };

  const options = baseOptions({
    indexAxis: horizontal ? 'y' : 'x',
    layout: horizontal ? { padding: { left: 2, right: 8 } } : { padding: { top: 4 } },
    scales: horizontal ? { x: valueScale, y: categoryScale } : { x: categoryScale, y: valueScale },
    plugins: {
      legend: { display: false },
      tooltip: tooltipConfig({
        callbacks: {
          title: (items) => (items[0] ? labels[items[0].dataIndex] || items[0].label : ''),
          ...(formatValue
            ? {
                label: (ctx) => {
                  const val = ctx.parsed[horizontal ? 'x' : 'y'];
                  const prefix = ctx.dataset.label ? `${ctx.dataset.label}: ` : '';
                  return ` ${prefix}${formatValue(val)}`;
                },
              }
            : {}),
        },
      }),
    },
  });

  if (!labels.length || !hasAny) {
    return (
      <div className="chart-empty" style={{ height }}>
        <span>No chart data recorded for this period yet.</span>
      </div>
    );
  }

  return (
    <div className="chart-box" style={{ height }}>
      <Bar data={data} options={options} />
    </div>
  );
}

export function LineChart({ labels = [], datasets = [], height = 260, fill = true, formatValue, tickFormat }) {
  const hasAny = datasets.some((ds) => (ds.data || []).some((v) => Number(v) !== 0));
  const data = {
    labels,
    datasets: datasets.map((ds, i) => {
      const color = ds.borderColor || PALETTE[i % PALETTE.length];
      return {
        borderColor: color,
        backgroundColor: ds.backgroundColor || (fill && i === 0 ? 'rgba(212,175,55,0.13)' : 'transparent'),
        pointBackgroundColor: '#FFFFFF',
        pointBorderColor: color,
        pointBorderWidth: 2,
        pointRadius: 3,
        pointHoverRadius: 5.5,
        borderWidth: 2.2,
        tension: 0.35,
        fill: ds.fill ?? (fill && i === 0),
        ...ds,
      };
    }),
  };

  const fmtTick = tickFormat || formatValue;
  const options = baseOptions({
    scales: {
      x: { ...baseAxis, grid: { display: false } },
      y: {
        ...baseAxis,
        beginAtZero: true,
        ticks: { ...baseAxis.ticks, callback: (v) => (fmtTick ? fmtTick(v) : v) },
      },
    },
    interaction: { mode: 'index', intersect: false },
    plugins: {
      legend: { display: false },
      tooltip: tooltipConfig(
        formatValue
          ? {
              callbacks: {
                label: (ctx) => ` ${ctx.dataset.label ? `${ctx.dataset.label}: ` : ''}${formatValue(ctx.parsed.y)}`,
              },
            }
          : {},
      ),
    },
  });

  if (!labels.length || !hasAny) {
    return (
      <div className="chart-empty" style={{ height }}>
        <span>No time-series activity recorded yet.</span>
      </div>
    );
  }

  return (
    <div className="chart-box" style={{ height }}>
      <Line data={data} options={options} />
    </div>
  );
}

export function DoughnutChart({
  labels = [],
  values = [],
  colors,
  height = 240,
  cutout = '70%',
  centerLabel,
  centerValue,
  formatValue,
}) {
  const total = values.reduce((acc, v) => acc + (Number(v) || 0), 0);
  if (!labels.length || total <= 0) {
    return (
      <div className="chart-empty" style={{ height }}>
        <span>No distribution data available yet.</span>
      </div>
    );
  }

  const data = {
    labels,
    datasets: [
      {
        data: values,
        backgroundColor: colors || values.map((_, i) => PALETTE[i % PALETTE.length]),
        borderColor: '#FFFFFF',
        borderWidth: 2.5,
        hoverOffset: 6,
      },
    ],
  };

  const options = baseOptions({
    cutout,
    plugins: {
      legend: { display: false },
      tooltip: tooltipConfig({
        callbacks: {
          label: (ctx) => {
            const val = Number(ctx.parsed) || 0;
            const pct = total > 0 ? Math.round((val / total) * 100) : 0;
            const formatted = formatValue ? formatValue(val) : val;
            return ` ${ctx.label}: ${formatted} (${pct}%)`;
          },
        },
      }),
    },
  });

  return (
    <div className="chart-box chart-doughnut-wrap" style={{ height }}>
      <Doughnut data={data} options={options} />
      {centerValue !== undefined || centerLabel ? (
        <div className="chart-doughnut-center" aria-hidden="true">
          {centerValue !== undefined ? <div className="cdc-val">{centerValue}</div> : null}
          {centerLabel ? <div className="cdc-lbl">{centerLabel}</div> : null}
        </div>
      ) : null}
    </div>
  );
}

export function ChartLegend({ items = [] }) {
  if (!items.length) return null;
  return (
    <div className="chart-legend">
      {items.map((item) => (
        <span className="cl-item" key={item.label}>
          <span className="cl-dot" style={{ background: item.color }} />
          <span className="cl-lbl">{item.label}</span>
          {item.value !== undefined ? <b className="cl-val">{item.value}</b> : null}
          {item.sub ? <span className="cl-sub">{item.sub}</span> : null}
        </span>
      ))}
    </div>
  );
}
