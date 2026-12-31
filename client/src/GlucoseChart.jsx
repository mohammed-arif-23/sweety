import { useMemo } from 'react'
import { CartesianGrid, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import { displayDate } from './format'

export function dailyTrend(report) {
  const readingsByDate = new Map()
  for (const reading of report.readings) {
    const values = readingsByDate.get(reading.date) || []
    values.push(Number(reading.value))
    readingsByDate.set(reading.date, values)
  }

  const points = []
  const date = new Date(report.from + 'T00:00:00Z')
  const end = new Date(report.to + 'T00:00:00Z')
  while (date <= end) {
    const key = date.toISOString().slice(0, 10)
    const values = readingsByDate.get(key) || []
    const average = values.length ? Math.round(values.reduce((sum, value) => sum + value, 0) / values.length * 10) / 10 : null
    points.push({ date: key, average, count: values.length })
    date.setUTCDate(date.getUTCDate() + 1)
  }
  return points
}

function ChartTooltip({ active, payload }) {
  if (!active || !payload?.length) return null
  const point = payload[0].payload
  if (point.average === null) return null
  return <div className="chart-tooltip">
    <strong>{displayDate(point.date)}</strong>
    <span>Average: {point.average.toFixed(1)} mg/dl</span>
    <small>{point.count} {point.count === 1 ? 'reading' : 'readings'}</small>
  </div>
}

export default function GlucoseChart({ report }) {
  const data = useMemo(() => dailyTrend(report), [report])
  if (!report.count) return null

  return <div className="glucose-chart">
    <div className="section-head">
      <div><span className="eyebrow">Trends</span><h2>Daily glucose average</h2></div>
      <span className="muted chart-unit">mg/dl</span>
    </div>
    <div className="chart-frame" role="img" aria-label={'Line chart of daily glucose averages from ' + displayDate(report.from) + ' to ' + displayDate(report.to)}>
      <ResponsiveContainer width="100%" height={240}>
        <LineChart data={data} margin={{ top: 15, right: 12, bottom: 4, left: 0 }}>
          <CartesianGrid vertical={false} stroke="#e2ebe5" strokeDasharray="4 4"/>
          <XAxis dataKey="date" tickFormatter={value => value.slice(8)} minTickGap={18} tick={{ fontSize: 11, fill: '#597464' }} axisLine={false} tickLine={false}/>
          <YAxis width={45} domain={['auto', 'auto']} tick={{ fontSize: 11, fill: '#597464' }} axisLine={false} tickLine={false}/>
          <Tooltip content={<ChartTooltip/>} cursor={{ stroke: '#b4cec1' }}/>
          <Line type="linear" dataKey="average" name="Daily average" stroke="#176d55" strokeWidth={2.5} dot={{ r: 3, fill: '#176d55', strokeWidth: 0 }} activeDot={{ r: 5 }} connectNulls={false} isAnimationActive={false}/>
        </LineChart>
      </ResponsiveContainer>
    </div>
    <p className="muted chart-note">Each point is the average of readings recorded on that day. Missing days are shown as gaps.</p>
    <details className="chart-data"><summary>View chart data</summary>
      <div className="table-wrap"><table><thead><tr><th>Date</th><th>Average (mg/dl)</th><th>Readings</th></tr></thead>
        <tbody>{data.map(point => <tr key={point.date}><td>{displayDate(point.date)}</td><td>{point.average === null ? '—' : point.average.toFixed(1)}</td><td>{point.count}</td></tr>)}</tbody>
      </table></div>
    </details>
  </div>
}
