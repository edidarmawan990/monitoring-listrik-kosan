'use client'
import { useEffect, useState, useCallback } from 'react'
import { supabase } from '../lib/supabase'
import {
  AreaChart, Area, XAxis, YAxis, Tooltip, ResponsiveContainer, CartesianGrid
} from 'recharts'
import {
  Zap, Thermometer, Droplets, Activity, AlertTriangle,
  Wifi, WifiOff, Power, RefreshCw, Clock, Battery
} from 'lucide-react'

const REFRESH_INTERVAL = 10000

function fmt(val, dec = 1) {
  if (val === null || val === undefined || isNaN(val)) return '—'
  return Number(val).toFixed(dec)
}

function timeLabel(ts) {
  if (!ts) return ''
  return new Date(ts).toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit', second: '2-digit' })
}

function StatCard({ icon: Icon, label, value, unit, color = 'accent', sub }) {
  const colors = {
    accent: 'text-sky-400',
    success: 'text-emerald-400',
    warning: 'text-amber-400',
    danger: 'text-red-400',
    purple: 'text-purple-400',
  }
  return (
    <div className="bg-card border border-border rounded-2xl p-4 flex flex-col gap-2 animate-fade">
      <div className="flex items-center gap-2">
        <Icon size={16} className={colors[color]} />
        <span className="text-xs text-slate-500 uppercase tracking-widest font-mono">{label}</span>
      </div>
      <div className="flex items-baseline gap-1">
        <span className={`text-3xl font-mono font-bold ${colors[color]}`}>{value}</span>
        <span className="text-sm text-slate-500">{unit}</span>
      </div>
      {sub && <span className="text-xs text-slate-600">{sub}</span>}
    </div>
  )
}

function RelayCard({ ch, label, isOn, onToggle, loading }) {
  return (
    <div className={`bg-card border rounded-2xl p-4 flex flex-col gap-3 transition-all duration-300 ${isOn ? 'border-sky-500/40' : 'border-border'}`}>
      <div className="flex items-center justify-between">
        <span className="text-xs text-slate-500 font-mono uppercase tracking-widest">CH {ch}</span>
        <span className={`text-xs px-2 py-0.5 rounded-full font-mono ${isOn ? 'bg-emerald-900/40 text-emerald-400' : 'bg-slate-800 text-slate-500'}`}>
          {isOn ? 'ON' : 'OFF'}
        </span>
      </div>
      <p className="text-sm font-medium text-slate-300">{label}</p>
      <button
        onClick={() => onToggle(ch, !isOn)}
        disabled={loading}
        className={`w-full py-2 rounded-xl text-sm font-mono font-bold transition-all duration-200 flex items-center justify-center gap-2
          ${isOn
            ? 'bg-red-900/30 text-red-400 border border-red-700/30 hover:bg-red-900/50'
            : 'bg-sky-900/30 text-sky-400 border border-sky-700/30 hover:bg-sky-900/50'
          } disabled:opacity-40`}
      >
        <Power size={14} />
        {loading ? 'Mengirim...' : isOn ? 'Matikan' : 'Nyalakan'}
      </button>
    </div>
  )
}

function AlertBanner({ overload, anomali }) {
  if (!overload && !anomali) return null
  return (
    <div className={`rounded-2xl px-4 py-3 flex items-center gap-3 border animate-fade
      ${overload ? 'bg-red-900/20 border-red-700/30 text-red-400' : 'bg-amber-900/20 border-amber-700/30 text-amber-400'}`}>
      <AlertTriangle size={18} />
      <div>
        <p className="font-mono font-bold text-sm">
          {overload ? '⚡ OVERLOAD TERDETEKSI' : '⚠ ANOMALI PENGGUNAAN'}
        </p>
        <p className="text-xs opacity-70 mt-0.5">
          {overload ? 'Daya melebihi batas — relay dimatikan otomatis' : 'Kamar kosong tapi daya masih tinggi — relay AC dimatikan'}
        </p>
      </div>
    </div>
  )
}

const CustomTooltip = ({ active, payload, label }) => {
  if (!active || !payload?.length) return null
  return (
    <div className="bg-surface border border-border rounded-xl px-3 py-2 text-xs font-mono">
      <p className="text-slate-400 mb-1">{label}</p>
      {payload.map((p, i) => (
        <p key={i} style={{ color: p.color }}>{p.name}: {fmt(p.value, 1)} {p.name === 'Daya' ? 'W' : p.name === 'Suhu' ? '°C' : ''}</p>
      ))}
    </div>
  )
}

export default function Dashboard() {
  const [latest, setLatest] = useState(null)
  const [history, setHistory] = useState([])
  const [relay, setRelay] = useState({ 1: false, 2: false, 3: false, 4: false })
  const [relayLoading, setRelayLoading] = useState({})
  const [lastUpdate, setLastUpdate] = useState(null)
  const [online, setOnline] = useState(true)
  const [loading, setLoading] = useState(true)

  const fetchData = useCallback(async () => {
    try {
      const { data: rows, error } = await supabase
        .from('data_pemantauan')
        .select('*')
        .order('created_at', { ascending: false })
        .limit(30)

      if (error) throw error

      if (rows && rows.length > 0) {
        const row = rows[0]
        setLatest(row)
        setRelay({
          1: row.relay1 ?? false,
          2: row.relay2 ?? false,
          3: row.relay3 ?? false,
          4: row.relay4_ac ?? false,
        })
        setLastUpdate(new Date())
        setOnline(true)

        const chartData = [...rows].reverse().map(r => ({
          time: timeLabel(r.cap_waktu || r.created_at),
          Daya: parseFloat(r.daya) || 0,
          Suhu: parseFloat(r.suhu) || 0,
          Tegangan: parseFloat(r.nilai) || 0,
        }))
        setHistory(chartData)
      }
    } catch (e) {
      console.error(e)
      setOnline(false)
    } finally {
      setLoading(false)
    }
  }, [])

  const sendRelayCommand = async (ch, state) => {
    setRelayLoading(prev => ({ ...prev, [ch]: true }))
    try {
      const { error } = await supabase
        .from('perintah_relai')
        .insert({ relay_id: ch, state, executed: false })
      if (error) throw error
      setRelay(prev => ({ ...prev, [ch]: state }))
    } catch (e) {
      console.error('Gagal kirim perintah relay:', e)
      alert('Gagal kirim perintah relay. Cek koneksi Supabase.')
    } finally {
      setRelayLoading(prev => ({ ...prev, [ch]: false }))
    }
  }

  useEffect(() => {
    fetchData()
    const interval = setInterval(fetchData, REFRESH_INTERVAL)
    return () => clearInterval(interval)
  }, [fetchData])

  const v = latest || {}
  const sisaToken = parseFloat(v.estimasi_sisa_token) || 0
  const tokenPct = Math.min(100, Math.max(0, (sisaToken / 50000) * 100))

  return (
    <div className="min-h-screen bg-base p-4 md:p-6 max-w-6xl mx-auto">

      {/* Header */}
      <div className="flex items-start justify-between mb-6 animate-fade">
        <div>
          <p className="text-xs font-mono text-sky-500 uppercase tracking-widest mb-1">Sistem Monitoring IoT</p>
          <h1 className="text-2xl font-bold text-white" style={{ fontFamily: 'Space Mono' }}>
            Monitor Listrik Kosan
          </h1>
          <p className="text-xs text-slate-600 mt-1">EDI DARMAWAN · NPM 27125044</p>
        </div>
        <div className="flex flex-col items-end gap-2">
          <div className={`flex items-center gap-2 text-xs font-mono px-3 py-1.5 rounded-full border
            ${online ? 'text-emerald-400 border-emerald-800 bg-emerald-900/20' : 'text-red-400 border-red-800 bg-red-900/20'}`}>
            {online ? <Wifi size={12} /> : <WifiOff size={12} />}
            {online ? 'Online' : 'Offline'}
            <span className={`w-2 h-2 rounded-full pulse-dot ${online ? 'bg-emerald-400' : 'bg-red-400'}`} />
          </div>
          <button onClick={fetchData} className="flex items-center gap-1 text-xs text-slate-500 hover:text-slate-300 transition-colors">
            <RefreshCw size={11} />
            <span className="font-mono">{lastUpdate ? timeLabel(lastUpdate.toISOString()) : '—'}</span>
          </button>
        </div>
      </div>

      {/* Alert banner */}
      <div className="mb-4">
        <AlertBanner overload={v.overload} anomali={v.anomali} />
      </div>

      {/* Stat cards */}
      {loading ? (
        <div className="grid grid-cols-2 md:grid-cols-4 gap-3 mb-6">
          {[...Array(8)].map((_, i) => (
            <div key={i} className="bg-card border border-border rounded-2xl p-4 h-24 animate-pulse" />
          ))}
        </div>
      ) : (
        <div className="grid grid-cols-2 md:grid-cols-4 gap-3 mb-6">
          <StatCard icon={Zap} label="Tegangan" value={fmt(v.nilai, 1)} unit="V" color="accent" />
          <StatCard icon={Activity} label="Arus" value={fmt(v.arus, 3)} unit="A" color="purple" />
          <StatCard icon={Zap} label="Daya" value={fmt(v.daya, 1)} unit="W" color="warning"
            sub={`PF: ${fmt(v.power_factor, 2)}`} />
          <StatCard icon={Battery} label="Energi" value={fmt(v.energi, 3)} unit="kWh" color="success" />
          <StatCard icon={Thermometer} label="Suhu" value={fmt(v.suhu, 1)} unit="°C" color="warning" />
          <StatCard icon={Droplets} label="Kelembaban" value={fmt(v.kelembaban, 0)} unit="%" color="accent" />
          <StatCard icon={Activity} label="Frekuensi" value={fmt(v.frekuensi, 1)} unit="Hz" color="purple" />
          <StatCard
            icon={v.pir_status ? Activity : Clock}
            label="PIR"
            value={v.pir_status ? 'ADA' : 'KOSONG'}
            unit=""
            color={v.pir_status ? 'success' : 'danger'}
            sub="Deteksi penghuni"
          />
        </div>
      )}

      {/* Token sisa */}
      <div className="bg-card border border-border rounded-2xl p-4 mb-6 animate-fade">
        <div className="flex items-center justify-between mb-3">
          <div className="flex items-center gap-2">
            <Battery size={16} className="text-amber-400" />
            <span className="text-xs font-mono text-slate-500 uppercase tracking-widest">Estimasi Sisa Token</span>
          </div>
          <span className="text-xl font-mono font-bold text-amber-400">
            Rp {sisaToken.toLocaleString('id-ID')}
          </span>
        </div>
        <div className="w-full bg-slate-800 rounded-full h-2">
          <div
            className={`h-2 rounded-full transition-all duration-700 ${tokenPct > 30 ? 'bg-emerald-500' : tokenPct > 10 ? 'bg-amber-500' : 'bg-red-500'}`}
            style={{ width: `${tokenPct}%` }}
          />
        </div>
        <div className="flex justify-between mt-1">
          <span className="text-xs text-slate-600 font-mono">Rp 0</span>
          <span className="text-xs text-slate-600 font-mono">{fmt(tokenPct, 0)}% sisa</span>
          <span className="text-xs text-slate-600 font-mono">Rp 50.000</span>
        </div>
      </div>

      {/* Grafik */}
      <div className="bg-card border border-border rounded-2xl p-4 mb-6 animate-fade">
        <p className="text-xs font-mono text-slate-500 uppercase tracking-widest mb-4">Grafik Konsumsi (30 data terakhir)</p>
        <ResponsiveContainer width="100%" height={200}>
          <AreaChart data={history} margin={{ top: 4, right: 4, left: -20, bottom: 0 }}>
            <defs>
              <linearGradient id="gDaya" x1="0" y1="0" x2="0" y2="1">
                <stop offset="5%" stopColor="#38bdf8" stopOpacity={0.3} />
                <stop offset="95%" stopColor="#38bdf8" stopOpacity={0} />
              </linearGradient>
              <linearGradient id="gSuhu" x1="0" y1="0" x2="0" y2="1">
                <stop offset="5%" stopColor="#fbbf24" stopOpacity={0.3} />
                <stop offset="95%" stopColor="#fbbf24" stopOpacity={0} />
              </linearGradient>
            </defs>
            <CartesianGrid strokeDasharray="3 3" stroke="#1e2d45" />
            <XAxis dataKey="time" tick={{ fontSize: 10, fill: '#475569', fontFamily: 'Space Mono' }} interval="preserveStartEnd" />
            <YAxis tick={{ fontSize: 10, fill: '#475569', fontFamily: 'Space Mono' }} />
            <Tooltip content={<CustomTooltip />} />
            <Area type="monotone" dataKey="Daya" stroke="#38bdf8" fill="url(#gDaya)" strokeWidth={2} dot={false} name="Daya" />
            <Area type="monotone" dataKey="Suhu" stroke="#fbbf24" fill="url(#gSuhu)" strokeWidth={2} dot={false} name="Suhu" />
          </AreaChart>
        </ResponsiveContainer>
        <div className="flex gap-4 mt-2 justify-center">
          <span className="flex items-center gap-1 text-xs font-mono text-sky-400"><span className="w-3 h-0.5 bg-sky-400 inline-block" /> Daya (W)</span>
          <span className="flex items-center gap-1 text-xs font-mono text-amber-400"><span className="w-3 h-0.5 bg-amber-400 inline-block" /> Suhu (°C)</span>
        </div>
      </div>

      {/* Relay control */}
      <div className="mb-6">
        <p className="text-xs font-mono text-slate-500 uppercase tracking-widest mb-3">Kontrol Relay</p>
        <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
          {[
            { ch: 1, label: 'Soket 1' },
            { ch: 2, label: 'Soket 2' },
            { ch: 3, label: 'Soket 3' },
            { ch: 4, label: 'AC / Beban Besar' },
          ].map(({ ch, label }) => (
            <RelayCard
              key={ch}
              ch={ch}
              label={label}
              isOn={relay[ch]}
              onToggle={sendRelayCommand}
              loading={relayLoading[ch]}
            />
          ))}
        </div>
      </div>

      {/* Footer */}
      <div className="text-center text-xs font-mono text-slate-700 pb-4">
        Auto refresh setiap 10 detik · Supabase Realtime · Edi Darmawan © 2025
      </div>
    </div>
  )
}
