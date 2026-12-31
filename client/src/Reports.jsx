import { useState } from 'react'
import GlucoseChart from './GlucoseChart'
import { displayDate, slots } from './format'

const periods = [['daily', 'Daily'], ['monthToDate', 'Month to date'], ['monthly', 'Previous month']]

export default function Reports({ reports }) {
  const [period, setPeriod] = useState('daily')
  if (!reports) return null
  const report = reports[period]
  return <section className="panel">
    <div className="section-head">
      <div><span className="eyebrow">Overview</span><h2>Glucose summary</h2></div>
      <div className="tabs" aria-label="Report period">{periods.map(([key, label]) => <button key={key} className={period === key ? 'active' : ''} aria-pressed={period === key} onClick={() => setPeriod(key)}>{label}</button>)}</div>
    </div>
    <p className="muted range">{displayDate(report.from)}{report.to !== report.from && ' – ' + displayDate(report.to)}</p>
    {!report.count ? <div className="empty">No readings for this period yet.</div> : <div className="stats">
      {[['Average', report.average.toFixed(1), 'mg/dl'], ['Highest', report.highest, 'mg/dl'], ['Lowest', report.lowest, 'mg/dl'], ['Readings', report.count, 'logged']].map(([label, value, unit]) => <div className="stat" key={label}><span>{label}</span><strong>{value}</strong><small>{unit}</small></div>)}
    </div>}
    {period !== 'daily' && report.count > 0 && <GlucoseChart report={report}/>}
    {period === 'daily' && report.count > 0 && <div className="daily-slots">{Object.entries(slots).map(([key, label]) => {
      const reading = report.readings.find(item => item.slot === key)
      return <div key={key}><span>{label}</span><strong>{reading ? reading.value + ' mg/dl' : 'Not recorded'}</strong></div>
    })}</div>}
  </section>
}
