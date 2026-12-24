import {
  Chart as ChartJS,
  CategoryScale,
  LinearScale,
  BarElement,
  PointElement,
  LineElement,
  ArcElement,
  Tooltip,
  Legend,
  Filler,
} from 'chart.js';
import { Bar, Line, Doughnut } from 'react-chartjs-2';

ChartJS.register(
  CategoryScale,
  LinearScale,
  BarElement,
  PointElement,
  LineElement,
  ArcElement,
  Tooltip,
  Legend,
  Filler
);

export const GB_CHART_COLORS = {
  purple: '#4e2280',
  purpleSoft: 'rgba(78, 34, 128, 0.16)',
  gold: '#c9a24b',
  goldSoft: 'rgba(201, 162, 75, 0.22)',
  success: '#15623b',
  info: '#1d4e89',
  danger: '#9b2226',
  palette: ['#4e2280', '#c9a24b', '#7340ad', '#1d4e89', '#15623b', '#8a5b0a'],
};

const BASE_OPTIONS = {
  responsive: true,
  maintainAspectRatio: false,
  plugins: {
    legend: {
      position: 'bottom',
      labels: {
        boxWidth: 12,
        padding: 16,
        font: { family: 'Inter, system-ui, sans-serif', size: 12 },
      },
    },
  },
};

export function ChartCard({ title, subtitle, type = 'bar', data, options = {}, height = 270, actions = null }) {
  const ChartComp = type === 'line' ? Line : type === 'doughnut' ? Doughnut : Bar;
  const mergedOptions = {
    ...BASE_OPTIONS,
    ...options,
    plugins: { ...BASE_OPTIONS.plugins, ...(options.plugins || {}) },
  };

  return (
    <div className="card">
      <div className="card-header">
        <div>
          <div className="card-title">{title}</div>
          {subtitle && <div className="card-subtitle">{subtitle}</div>}
        </div>
        {actions}
      </div>
      <div className="card-body">
        <div className="chart-container" style={{ height }}>
          <ChartComp data={data} options={mergedOptions} />
        </div>
      </div>
    </div>
  );
}
