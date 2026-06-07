import { NextResponse } from 'next/server'
import { getErpKpiData } from '@/lib/erp-kpi'

export const dynamic = 'force-dynamic'

export async function GET() {
  try {
    const data = await getErpKpiData()
    return NextResponse.json(data)
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : 'ERP KPI fetch failed' },
      { status: 503 }
    )
  }
}
