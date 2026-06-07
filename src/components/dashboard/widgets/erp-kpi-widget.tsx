'use client'

import { useEffect, useState } from 'react'
import type { DashboardData } from '../widget-primitives'
import type { ErpKpiData } from '@/lib/erp-kpi'

interface Props {
  data: DashboardData
}

export function ErpKpiWidget({ data: _dashboardData }: Props) {
  const [kpi, setKpi] = useState<ErpKpiData | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    let cancelled = false

    async function fetchKpi() {
      try {
        const res = await fetch('/api/erp/kpi')
        if (!res.ok) throw new Error(`HTTP ${res.status}`)
        const json = await res.json()
        if (!cancelled) {
          setKpi(json)
          setError(null)
        }
      } catch (e) {
        if (!cancelled) {
          setError(e instanceof Error ? e.message : 'Failed to load ERP data')
        }
      } finally {
        if (!cancelled) setLoading(false)
      }
    }

    fetchKpi()
    const interval = setInterval(fetchKpi, 60_000) // refresh every minute
    return () => {
      cancelled = true
      clearInterval(interval)
    }
  }, [])

  if (loading) {
    return (
      <section className="rounded-xl border border-border/50 bg-card/50 p-5">
        <h3 className="text-sm font-semibold text-foreground/80 mb-4">ERP KPI — Groupe Hamlet</h3>
        <div className="flex items-center justify-center py-8 text-muted-foreground text-sm">
          Chargement des données ERP...
        </div>
      </section>
    )
  }

  if (error) {
    return (
      <section className="rounded-xl border border-border/50 bg-card/50 p-5">
        <h3 className="text-sm font-semibold text-foreground/80 mb-4">ERP KPI — Groupe Hamlet</h3>
        <div className="flex items-center justify-center py-8 text-red-400 text-sm">
          ⚠️ {error}
        </div>
        <p className="text-xs text-muted-foreground text-center">
          Vérifiez la connexion SSH tunnel vers le serveur ERP
        </p>
      </section>
    )
  }

  if (!kpi) return null

  const fmt = (n: number) => n.toLocaleString('fr-FR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })

  return (
    <section className="rounded-xl border border-border/50 bg-card/50 p-5 space-y-4">
      <div className="flex items-center justify-between">
        <h3 className="text-sm font-semibold text-foreground/80">ERP KPI — Groupe Hamlet</h3>
        <span className="text-2xs text-muted-foreground">
          {new Date(kpi.generatedAt).toLocaleTimeString('fr-FR')}
        </span>
      </div>

      {/* Summary cards */}
      <div className="grid grid-cols-2 xl:grid-cols-4 gap-3">
        <SummaryCard label="CA HT Mensuel" value={`${fmt(kpi.totals.caMonth)} MAD`} color="blue" />
        <SummaryCard label="CA HT YTD" value={`${fmt(kpi.totals.caYtd)} MAD`} color="green" />
        <SummaryCard label="Encours Clients" value={`${fmt(kpi.totals.encours)} MAD`} color="yellow" />
        <SummaryCard
          label="Trésorerie"
          value={`${fmt(kpi.totals.tresorerie)} MAD`}
          color={kpi.totals.tresorerie >= 0 ? 'green' : 'red'}
        />
      </div>

      {/* Company breakdown table */}
      <div className="overflow-x-auto">
        <table className="w-full text-sm">
          <thead>
            <tr className="border-b border-border/50">
              <th className="text-left py-2 px-3 text-xs font-medium text-muted-foreground uppercase tracking-wide">Société</th>
              <th className="text-right py-2 px-3 text-xs font-medium text-muted-foreground uppercase tracking-wide">CA HT / mois</th>
              <th className="text-right py-2 px-3 text-xs font-medium text-muted-foreground uppercase tracking-wide">CA HT YTD</th>
              <th className="text-right py-2 px-3 text-xs font-medium text-muted-foreground uppercase tracking-wide">Encours</th>
              <th className="text-right py-2 px-3 text-xs font-medium text-muted-foreground uppercase tracking-wide">Trésorerie</th>
            </tr>
          </thead>
          <tbody>
            {kpi.companies.map((c) => (
              <tr key={c.id} className="border-b border-border/30 hover:bg-muted/20 transition-colors">
                <td className="py-2 px-3 font-medium">{c.name}</td>
                <td className="py-2 px-3 text-right font-mono text-xs">{fmt(c.caMonth)}</td>
                <td className="py-2 px-3 text-right font-mono text-xs">{fmt(c.caYtd)}</td>
                <td className="py-2 px-3 text-right font-mono text-xs">{fmt(c.encours)}</td>
                <td className={`py-2 px-3 text-right font-mono text-xs ${c.tresorerie < 0 ? 'text-red-400' : 'text-green-400'}`}>
                  {fmt(c.tresorerie)}
                </td>
              </tr>
            ))}
            <tr className="border-t-2 border-border/60 font-semibold">
              <td className="py-2 px-3">TOTAL</td>
              <td className="py-2 px-3 text-right font-mono text-xs">{fmt(kpi.totals.caMonth)}</td>
              <td className="py-2 px-3 text-right font-mono text-xs">{fmt(kpi.totals.caYtd)}</td>
              <td className="py-2 px-3 text-right font-mono text-xs">{fmt(kpi.totals.encours)}</td>
              <td className={`py-2 px-3 text-right font-mono text-xs ${kpi.totals.tresorerie < 0 ? 'text-red-400' : 'text-green-400'}`}>
                {fmt(kpi.totals.tresorerie)}
              </td>
            </tr>
          </tbody>
        </table>
      </div>

      {/* Meta Ads section */}
      <div className="border-t border-border/30 pt-3">
        <h4 className="text-xs font-medium text-muted-foreground uppercase tracking-wide mb-2">Budget Meta Ads</h4>
        {kpi.metaAds.length > 0 ? (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-2">
            {kpi.metaAds.map((m) => (
              <div key={m.company} className="flex items-center justify-between rounded-lg bg-muted/20 px-3 py-2">
                <span className="text-sm font-medium">{m.company}</span>
                <span className="text-xs text-muted-foreground">
                  {m.dailyBudget > 0 ? `${fmt(m.dailyBudget)} MAD/jour` : 'Non configuré'}
                </span>
              </div>
            ))}
          </div>
        ) : (
          <p className="text-xs text-muted-foreground italic">
            ⚠️ Pas encore connecté — configurez l'API Meta Marketing ou Google Sheets
          </p>
        )}
      </div>
    </section>
  )
}

function SummaryCard({ label, value, color }: { label: string; value: string; color: string }) {
  const colorMap: Record<string, string> = {
    blue: 'text-blue-400',
    green: 'text-green-400',
    yellow: 'text-yellow-400',
    red: 'text-red-400',
    purple: 'text-purple-400',
  }

  return (
    <div className="rounded-lg bg-muted/20 border border-border/30 p-3">
      <div className="text-xs text-muted-foreground mb-1">{label}</div>
      <div className={`text-lg font-bold font-mono ${colorMap[color] || 'text-foreground'}`}>
        {value}
      </div>
    </div>
  )
}
