import type { ReactNode } from 'react'
import { useQuery } from '@tanstack/react-query'
import { supabase } from '../lib/supabase'
import { PLAN_LIMITS, PLAN_NAME, formatBytes, formatCount, weekRangeLabel } from '../lib/usage'

type Usage = {
  database_bytes: number
  storage_bytes: number
  tables: { name: string; bytes: number; rows: number }[]
  buckets: { name: string; bytes: number; files: number }[]
}

type WeeklyVisit = { week_start: string; visitors: number; pageviews: number }

/** 홈페이지에서 글을 올릴 수 있는 방. label 은 홈페이지 메뉴 이름과 맞춘다. */
const BOARDS: { label: string; table: string; match?: Record<string, string> }[] = [
  { label: '공지사항', table: 'notices' },
  { label: '주보', table: 'bulletins' },
  { label: '주일 설교', table: 'sermons', match: { service_type: 'sunday' } },
  { label: '수요 예배', table: 'sermons', match: { service_type: 'wednesday' } },
  { label: '찬양 콘티', table: 'praise_setlists' },
  { label: '교육 자료', table: 'education_materials' },
  { label: '행사 사진(앨범)', table: 'photo_albums' },
  { label: '은혜 간증', table: 'testimonies' },
  { label: '선교 소식', table: 'mission_news' },
  { label: '자료실', table: 'resources' },
  { label: '데일리 말씀', table: 'daily_verses' },
]

async function countRows(table: string, match: Record<string, string> | undefined, activeOnly: boolean) {
  // head: true — 행은 받지 않고 개수만 센다.
  let query = supabase.from(table).select('id', { count: 'exact', head: true })
  if (match) query = query.match(match)
  if (activeOnly) query = query.eq('is_active', true)
  const { count, error } = await query
  if (error) throw error
  return count ?? 0
}

function Card({ title, note, children }: { title: string; note?: string; children: ReactNode }) {
  return (
    <section className="rounded border border-gray-200 p-5">
      <div className="mb-4 flex items-baseline justify-between gap-3">
        <h3 className="text-base font-semibold text-gray-900">{title}</h3>
        {note && <span className="text-xs text-gray-400">{note}</span>}
      </div>
      {children}
    </section>
  )
}

function Meter({ label, used, limit }: { label: string; used: number; limit: number }) {
  const percent = Math.min(100, (used / limit) * 100)
  // 80% 를 넘으면 노랑, 95% 를 넘으면 빨강 — 플랜을 올려야 할 때가 눈에 띄도록.
  const color = percent >= 95 ? 'bg-red-500' : percent >= 80 ? 'bg-amber-500' : 'bg-gray-900'

  return (
    <div>
      <div className="flex items-baseline justify-between gap-3 text-sm">
        <span className="font-medium text-gray-700">{label}</span>
        <span className="text-gray-500">
          {formatBytes(used)} / {formatBytes(limit)} ({percent < 0.1 ? '0.1% 미만' : `${percent.toFixed(1)}%`})
        </span>
      </div>
      <div className="mt-2 h-2 overflow-hidden rounded-full bg-gray-100">
        <div className={`h-full rounded-full ${color}`} style={{ width: `${Math.max(percent, 1)}%` }} />
      </div>
      <p className="mt-1 text-xs text-gray-400">남은 용량 {formatBytes(Math.max(0, limit - used))}</p>
    </div>
  )
}

function UsageCard() {
  const { data, isLoading, error } = useQuery({
    queryKey: ['db_usage'],
    queryFn: async () => {
      const { data, error } = await supabase.rpc('db_usage')
      if (error) throw error
      return data as Usage
    },
  })

  return (
    <Card title="용량 사용량" note={`Supabase ${PLAN_NAME} 플랜 포함량 기준`}>
      {isLoading && <p className="text-sm text-gray-400">불러오는 중...</p>}
      {error && <p className="text-sm text-red-600">{(error as Error).message}</p>}
      {data && (
        <div className="flex flex-col gap-5">
          <Meter label="데이터베이스" used={data.database_bytes} limit={PLAN_LIMITS.database} />
          <Meter label="파일 저장소(Storage)" used={data.storage_bytes} limit={PLAN_LIMITS.storage} />

          <div className="grid gap-5 sm:grid-cols-2">
            <div>
              <p className="mb-2 text-xs font-medium text-gray-500">저장소 버킷별</p>
              <ul className="flex flex-col gap-1 text-sm text-gray-600">
                {data.buckets.map((bucket) => (
                  <li key={bucket.name} className="flex justify-between gap-3">
                    <span className="truncate">{bucket.name}</span>
                    <span className="shrink-0 text-gray-400">
                      {formatBytes(bucket.bytes)} · {formatCount(bucket.files)}개
                    </span>
                  </li>
                ))}
                {data.buckets.length === 0 && <li className="text-gray-400">올라간 파일이 없습니다.</li>}
              </ul>
            </div>
            <div>
              <p className="mb-2 text-xs font-medium text-gray-500">자리를 많이 쓰는 표</p>
              <ul className="flex flex-col gap-1 text-sm text-gray-600">
                {data.tables.map((table) => (
                  <li key={table.name} className="flex justify-between gap-3">
                    <span className="truncate">{table.name}</span>
                    <span className="shrink-0 text-gray-400">{formatBytes(table.bytes)}</span>
                  </li>
                ))}
              </ul>
            </div>
          </div>
        </div>
      )}
    </Card>
  )
}

function VisitsCard() {
  const { data, isLoading, error } = useQuery({
    queryKey: ['weekly_visits'],
    queryFn: async () => {
      const { data, error } = await supabase.rpc('weekly_visits', { weeks: 8 })
      if (error) throw error
      return data as WeeklyVisit[]
    },
  })

  const max = Math.max(1, ...(data?.map((week) => week.visitors) ?? []))

  return (
    <Card title="주간 방문자" note="주일 시작 · 시드니 기준">
      {isLoading && <p className="text-sm text-gray-400">불러오는 중...</p>}
      {error && <p className="text-sm text-red-600">{(error as Error).message}</p>}
      {data && data.length > 0 && (
        <table className="w-full text-left text-sm">
          <thead>
            <tr className="border-b border-gray-200 text-xs text-gray-500">
              <th className="py-2 font-medium">주간</th>
              <th className="py-2 font-medium">순 방문자</th>
              <th className="py-2 font-medium">페이지뷰</th>
              <th className="w-1/3 py-2" />
            </tr>
          </thead>
          <tbody>
            {data.map((week, index) => (
              <tr key={week.week_start} className="border-b border-gray-100">
                <td className="py-2 text-gray-700">
                  {weekRangeLabel(week.week_start)}
                  {index === 0 && <span className="ml-2 text-xs text-gray-400">이번 주</span>}
                </td>
                <td className="py-2 font-medium text-gray-900">{formatCount(week.visitors)}</td>
                <td className="py-2 text-gray-600">{formatCount(week.pageviews)}</td>
                <td className="py-2">
                  <div className="h-2 overflow-hidden rounded-full bg-gray-100">
                    <div
                      className="h-full rounded-full bg-gray-900"
                      style={{ width: `${(week.visitors / max) * 100}%` }}
                    />
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
      {data?.length === 0 && (
        <p className="text-sm text-gray-400">
          아직 기록된 방문이 없습니다. 홈페이지를 한 번 열면 그날부터 집계됩니다.
        </p>
      )}
    </Card>
  )
}

function BoardCountsCard() {
  const { data, isLoading, error } = useQuery({
    queryKey: ['board_counts'],
    queryFn: async () =>
      Promise.all(
        BOARDS.map(async (board) => ({
          ...board,
          total: await countRows(board.table, board.match, false),
          active: await countRows(board.table, board.match, true),
        })),
      ),
  })

  return (
    <Card title="게시물 수" note="게시중 / 전체">
      {isLoading && <p className="text-sm text-gray-400">불러오는 중...</p>}
      {error && <p className="text-sm text-red-600">{(error as Error).message}</p>}
      {data && (
        <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {data.map((board) => (
            <li
              key={board.label}
              className="flex items-baseline justify-between gap-3 rounded bg-gray-50 px-3 py-2.5"
            >
              <span className="truncate text-sm text-gray-700">{board.label}</span>
              <span className="shrink-0 text-sm text-gray-900">
                <span className="font-semibold">{formatCount(board.active)}</span>
                <span className="text-gray-400"> / {formatCount(board.total)}</span>
              </span>
            </li>
          ))}
        </ul>
      )}
    </Card>
  )
}

export function Dashboard() {
  return (
    <div className="flex max-w-4xl flex-col gap-6">
      <div>
        <h2 className="text-xl font-semibold text-gray-900">대시보드</h2>
        <p className="mt-1 text-sm text-gray-500">STLC 홈페이지 관리자 페이지입니다.</p>
      </div>
      <BoardCountsCard />
      <VisitsCard />
      <UsageCard />
    </div>
  )
}
