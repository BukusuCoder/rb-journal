import React from 'react';
import { Line } from 'react-chartjs-2';
import {
  Chart as ChartJS,
  CategoryScale,
  LinearScale,
  PointElement,
  LineElement,
  Title,
  Tooltip,
  Legend,
  Filler,
} from 'chart.js';

ChartJS.register(CategoryScale, LinearScale, PointElement, LineElement, Title, Tooltip, Legend, Filler);

export default function EquityCurve({ equityCurve = [] }) {
  if (!equityCurve.length) {
    return <div className="equity-curve"><p>No trade history yet to chart.</p></div>;
  }

  const labels = equityCurve.map((p) => p.date?.slice(0, 10));
  const equityData = equityCurve.map((p) => p.equity);

  const data = {
    labels,
    datasets: [
      {
        label: 'Equity Curve',
        data: equityData,
        borderColor: '#2563eb',
        backgroundColor: 'rgba(37, 99, 235, 0.1)',
        fill: true,
        tension: 0.2,
        pointRadius: 2,
      },
    ],
  };

  const options = {
    responsive: true,
    plugins: {
      legend: { display: false },
      title: { display: true, text: 'Cumulative P/L' },
    },
    scales: {
      x: { ticks: { maxTicksLimit: 10 } },
      y: { beginAtZero: false },
    },
  };

  return (
    <div className="equity-curve">
      <Line data={data} options={options} />
    </div>
  );
}
