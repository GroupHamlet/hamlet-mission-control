/**
 * ERP KPI data fetcher for Groupe Hamlet
 * Connects to Hamlet ERP PostgreSQL via SSH tunnel or direct connection.
 *
 * Environment variables (set in .env.local):
 *   ERP_POSTGRES_HOST     — default: localhost (use localhost with SSH tunnel)
 *   ERP_POSTGRES_PORT     — default: 5432
 *   ERP_POSTGRES_DB       — default: hamlet_prod
 *   ERP_POSTGRES_USER     — default: hamlet_prod
 *   ERP_POSTGRES_PASSWORD — required
 *   ERP_POSTGRES_SCHEMA   — default: prod
 */

import { Pool } from 'pg'

const pool = new Pool({
  host: process.env.ERP_POSTGRES_HOST || 'localhost',
  port: parseInt(process.env.ERP_POSTGRES_PORT || '5432', 10),
  database: process.env.ERP_POSTGRES_DB || 'hamlet_prod',
  user: process.env.ERP_POSTGRES_USER || 'hamlet_prod',
  password: process.env.ERP_POSTGRES_PASSWORD || '',
  max: 5,
  idleTimeoutMillis: 30000,
  connectionTimeoutMillis: 5000,
})

export interface CompanyKpi {
  id: number
  name: string
  caMonth: number
  caYtd: number
  encours: number
  tresorerie: number
}

export interface ErpKpiData {
  generatedAt: string
  companies: CompanyKpi[]
  totals: {
    caMonth: number
    caYtd: number
    encours: number
    tresorerie: number
  }
  metaAds: MetaAdsBudget[]
}

export interface MetaAdsBudget {
  company: string
  dailyBudget: number
  monthlyBudget: number
  spentToday: number
  spentMonth: number
}

const COMPANY_MAP: Record<number, string> = {
  1: 'Hamlet',
  2: 'Ophelia',
  3: 'Horatio',
  4: 'Alithea',
  5: 'Polonius',
  6: 'In-Spire',
}

const COMPANY_IDS = [1, 2, 3, 4, 5, 6]
const SCHEMA = process.env.ERP_POSTGRES_SCHEMA || 'prod'

export async function getErpKpiData(): Promise<ErpKpiData> {
  const client = await pool.connect()
  const now = new Date()
  const year = now.getFullYear()
  const month = now.getMonth() + 1

  try {
    const companies: CompanyKpi[] = []

    for (const cid of COMPANY_IDS) {
      // CA HT mois courant
      const caMonthResult = await client.query(
        `SELECT COALESCE(SUM(total_ht), 0) as total
         FROM ${SCHEMA}.sales_document
         WHERE company_id = $1
           AND document_type = 'invoice'
           AND lifecycle_status IN ('confirmed', 'done')
           AND EXTRACT(YEAR FROM document_date) = $2
           AND EXTRACT(MONTH FROM document_date) = $3
           AND deleted_at IS NULL`,
        [cid, year, month]
      )

      // CA HT YTD
      const caYtdResult = await client.query(
        `SELECT COALESCE(SUM(total_ht), 0) as total
         FROM ${SCHEMA}.sales_document
         WHERE company_id = $1
           AND document_type = 'invoice'
           AND lifecycle_status IN ('confirmed', 'done')
           AND EXTRACT(YEAR FROM document_date) = $2
           AND deleted_at IS NULL`,
        [cid, year]
      )

      // Encours (factures non payées)
      const encoursResult = await client.query(
        `SELECT COALESCE(SUM(total_ttc), 0) as total
         FROM ${SCHEMA}.sales_document
         WHERE company_id = $1
           AND document_type = 'invoice'
           AND lifecycle_status IN ('confirmed', 'done')
           AND payment_status IN ('unpaid', 'partial')
           AND deleted_at IS NULL`,
        [cid]
      )

      // Trésorerie (banque + caisse)
      const tresoResult = await client.query(
        `SELECT
           COALESCE((
             SELECT SUM(CASE WHEN bo.type = 'credit' THEN bo.amount ELSE 0 END)
                    - SUM(CASE WHEN bo.type = 'debit' THEN bo.amount ELSE 0 END)
             FROM ${SCHEMA}.accounting_bank_operation bo
             JOIN ${SCHEMA}.accounting_bank_account ba ON ba.id = bo.bank_account_id
             WHERE ba.company_id = $1 AND ba.is_active = true AND ba.deleted_at IS NULL
           ), 0) +
           COALESCE((
             SELECT SUM(cs.opening_balance)
                    + SUM(CASE WHEN co.type = 'credit' THEN co.amount ELSE 0 END)
                    - SUM(CASE WHEN co.type = 'debit' THEN co.amount ELSE 0 END)
             FROM ${SCHEMA}.accounting_caisse_session cs
             JOIN ${SCHEMA}.accounting_caisse c ON c.id = cs.caisse_id
             LEFT JOIN ${SCHEMA}.accounting_caisse_operation co ON co.session_id = cs.id AND co.deleted_at IS NULL
             WHERE c.company_id = $1 AND c.is_active = true AND cs.deleted_at IS NULL
           ), 0) as total`,
        [cid]
      )

      companies.push({
        id: cid,
        name: COMPANY_MAP[cid] || `Company ${cid}`,
        caMonth: parseFloat(caMonthResult.rows[0]?.total || 0),
        caYtd: parseFloat(caYtdResult.rows[0]?.total || 0),
        encours: parseFloat(encoursResult.rows[0]?.total || 0),
        tresorerie: parseFloat(tresoResult.rows[0]?.total || 0),
      })
    }

    // Meta Ads — placeholder until API/Sheets integration
    const metaAds: MetaAdsBudget[] = [
      { company: 'Ophelia', dailyBudget: 0, monthlyBudget: 0, spentToday: 0, spentMonth: 0 },
      { company: 'Horatio', dailyBudget: 0, monthlyBudget: 0, spentToday: 0, spentMonth: 0 },
    ]

    return {
      generatedAt: new Date().toISOString(),
      companies,
      totals: {
        caMonth: companies.reduce((s, c) => s + c.caMonth, 0),
        caYtd: companies.reduce((s, c) => s + c.caYtd, 0),
        encours: companies.reduce((s, c) => s + c.encours, 0),
        tresorerie: companies.reduce((s, c) => s + c.tresorerie, 0),
      },
      metaAds,
    }
  } finally {
    client.release()
  }
}
