"use client";

import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import type { DataProfile } from "@/modules/processing/schema";

export function CompletenessChart({ profile }: { profile: DataProfile }) {
  const data = profile.columns.map(({ name, missing }) => ({
    name,
    complete: Math.round((profile.rows - missing) * 1000 / profile.rows) / 10,
  }));

  return <div className="chart-scroll" aria-label="Biểu đồ tỷ lệ dữ liệu đầy đủ theo cột">
    <div style={{ minWidth: Math.max(300, data.length * 82), height: 248 }}>
      <ResponsiveContainer width="100%" height="100%" initialDimension={{ width: 300, height: 248 }}>
        <BarChart data={data}>
          <CartesianGrid stroke="#e8eeeb" vertical={false} />
          <XAxis dataKey="name" interval={0} tick={{ fontSize: 11, fill: "#53675d" }}
            tickFormatter={(name: string) => name.length > 10 ? name.slice(0, 9) + "…" : name} />
          <YAxis domain={[0, 100]} unit="%" tick={{ fontSize: 11, fill: "#53675d" }} width={43} />
          <Tooltip formatter={(value) => [value + "%", "Độ đầy đủ"]} />
          <Bar dataKey="complete" fill="#20805d" radius={[5, 5, 0, 0]} maxBarSize={42} isAnimationActive={false} />
        </BarChart>
      </ResponsiveContainer>
    </div>
  </div>;
}
