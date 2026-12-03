"use client";

import {
  Area, AreaChart, Bar, BarChart, CartesianGrid, Cell, Legend,
  Line, LineChart, Pie, PieChart, ResponsiveContainer, Tooltip, XAxis, YAxis,
} from "recharts";
import type { ReportChart } from "./engine";

const color = "#167451";
const palette = [color, "#369678", "#8cc4a3", "#275d77", "#739bb0", "#d6a55b", "#8c695d", "#635799"];

export function EditionChart({ chart }: { chart: ReportChart }) {
  const axes = <>
    <CartesianGrid stroke="#e1eae5" vertical={false} />
    <XAxis dataKey="label" tick={{ fontSize: 11 }} tickFormatter={(value) => String(value).slice(0, 15)} />
    <YAxis width={45} tick={{ fontSize: 11 }} />
    <Tooltip />
  </>;

  return <figure className="edition-chart">
    <figcaption>{chart.title}</figcaption>
    <ResponsiveContainer width="100%" height={230} initialDimension={{ width: 380, height: 230 }}>
      {chart.kind === "donut" ? <PieChart>
        <Pie data={chart.points} nameKey="label" dataKey="value" innerRadius={43} outerRadius={77} isAnimationActive={false}>
          {chart.points.map((_, index) => <Cell key={index} fill={palette[index % palette.length]} />)}
        </Pie><Legend /><Tooltip />
      </PieChart> : chart.kind === "area" ? <AreaChart data={chart.points}>{axes}
        <Area dataKey="value" stroke={color} fill="#a5d9c0" isAnimationActive={false} />
      </AreaChart> : chart.kind === "line" ? <LineChart data={chart.points}>{axes}
        <Line dataKey="value" stroke={color} isAnimationActive={false} />
      </LineChart> : <BarChart data={chart.points}>{axes}
        <Bar dataKey="value" fill={color} isAnimationActive={false} />
      </BarChart>}
    </ResponsiveContainer>
  </figure>;
}
