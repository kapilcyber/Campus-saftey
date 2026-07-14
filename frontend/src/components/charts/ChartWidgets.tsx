import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
  Line,
  LineChart,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { GlassCard } from "@/components/glass/GlassCard";

const chartColors = { primary: "hsl(142 70% 45%)", secondary: "hsl(217 33% 40%)" };

export function AttendanceTrendChart({ data }: { data: { day: string; present: number; absent: number }[] }) {
  return (
    <GlassCard className="flex h-full min-h-[300px] flex-col">
      <div className="mb-4">
        <h3 className="text-sm font-semibold">Attendance Trends</h3>
        <p className="text-xs text-muted-foreground">Last 7 days — present vs absent</p>
      </div>
      <div className="flex-1 min-h-[220px]">
        <ResponsiveContainer width="100%" height="100%">
        <AreaChart data={data}>
          <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" />
          <XAxis dataKey="day" stroke="hsl(var(--muted-foreground))" fontSize={12} />
          <YAxis stroke="hsl(var(--muted-foreground))" fontSize={12} />
          <Tooltip contentStyle={{ background: "hsl(var(--card))", border: "1px solid hsl(var(--border))" }} />
          <Legend />
          <Area type="monotone" dataKey="present" stroke={chartColors.primary} fill={chartColors.primary} fillOpacity={0.2} />
          <Area type="monotone" dataKey="absent" stroke={chartColors.secondary} fill={chartColors.secondary} fillOpacity={0.15} />
        </AreaChart>
        </ResponsiveContainer>
      </div>
    </GlassCard>
  );
}

export function CrowdBarChart({ data }: { data: { zone_name?: string; day?: string; occupancy?: number; current_count?: number }[] }) {
  return (
    <GlassCard className="flex h-full min-h-[300px] flex-col">
      <div className="mb-4">
        <h3 className="text-sm font-semibold">Crowd Density</h3>
        <p className="text-xs text-muted-foreground">Current occupancy by zone</p>
      </div>
      <div className="flex-1 min-h-[220px]">
        <ResponsiveContainer width="100%" height="100%">
        <BarChart data={data}>
          <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" />
          <XAxis dataKey={data[0]?.zone_name ? "zone_name" : "day"} stroke="hsl(var(--muted-foreground))" fontSize={12} />
          <YAxis stroke="hsl(var(--muted-foreground))" fontSize={12} />
          <Tooltip contentStyle={{ background: "hsl(var(--card))", border: "1px solid hsl(var(--border))" }} />
          <Bar dataKey={data[0]?.current_count !== undefined ? "current_count" : "occupancy"} fill={chartColors.primary} radius={[6, 6, 0, 0]} />
        </BarChart>
        </ResponsiveContainer>
      </div>
    </GlassCard>
  );
}

export function AttendancePieChart({ data }: { data: { name: string; value: number }[] }) {
  const colors = ["hsl(142 70% 45%)", "hsl(0 63% 45%)", "hsl(45 90% 50%)", "hsl(217 33% 50%)"];
  return (
    <GlassCard>
      <h3 className="mb-4 text-sm font-medium text-muted-foreground">Attendance Summary</h3>
      <ResponsiveContainer width="100%" height={280}>
        <PieChart>
          <Pie data={data} dataKey="value" nameKey="name" cx="50%" cy="50%" outerRadius={90} label>
            {data.map((_, i) => (
              <Cell key={i} fill={colors[i % colors.length]} />
            ))}
          </Pie>
          <Tooltip contentStyle={{ background: "hsl(var(--card))", border: "1px solid hsl(var(--border))" }} />
          <Legend />
        </PieChart>
      </ResponsiveContainer>
    </GlassCard>
  );
}

export function CrowdLineChart({ data }: { data: { day: string; occupancy: number }[] }) {
  return (
    <GlassCard>
      <h3 className="mb-4 text-sm font-medium text-muted-foreground">Crowd Trends</h3>
      <ResponsiveContainer width="100%" height={280}>
        <LineChart data={data}>
          <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" />
          <XAxis dataKey="day" stroke="hsl(var(--muted-foreground))" fontSize={12} />
          <YAxis stroke="hsl(var(--muted-foreground))" fontSize={12} />
          <Tooltip contentStyle={{ background: "hsl(var(--card))", border: "1px solid hsl(var(--border))" }} />
          <Line type="monotone" dataKey="occupancy" stroke={chartColors.primary} strokeWidth={2} dot={false} />
        </LineChart>
      </ResponsiveContainer>
    </GlassCard>
  );
}
