import { useState } from 'react'
import { supabase } from '../lib/supabase'
import { ManuscriptPanel } from '../components/ManuscriptPanel'

type Dir = 'ko-en' | 'en-ko' | 'ko-bn' | 'ko-to'

const PUBLIC_URL = 'https://stlc-web.vercel.app/live'

/**
 * 실시간 통역: 번역 엔진(stlc-live.duckdns.org)의 조작 창을 새 탭으로 연다.
 * live-token Edge Function이 관리자인지 확인하고 10분짜리 입장권을 붙인 주소를 돌려준다.
 * 엔진 쿠키가 SameSite=Strict이고 마이크 권한도 필요해서 iframe으로 넣지 않는다.
 */
export function LivePage() {
  const [opening, setOpening] = useState<Dir | null>(null)
  const [error, setError] = useState<string | null>(null)

  async function open(dir: Dir) {
    setError(null)
    setOpening(dir)
    // 휴대폰 브라우저는 await 뒤의 window.open을 팝업으로 막으므로, 누른 즉시 빈 탭을 먼저 연다.
    const tab = window.open('', '_blank')
    const { data, error } = await supabase.functions.invoke('live-token', { body: { role: 'control', dir } })
    setOpening(null)

    if (!error && typeof data?.url === 'string') {
      if (tab) tab.location.href = data.url
      else window.location.href = data.url
      return
    }
    tab?.close()
    setError(
      !error && data?.offline
        ? '번역 서버가 응답하지 않습니다. 잠시 후 다시 시도하세요.'
        : `조작 창을 열지 못했습니다: ${error?.message ?? '알 수 없는 오류'}`,
    )
  }

  return (
    <div className="max-w-2xl">
      <h2 className="mb-4 text-xl font-semibold text-gray-900">실시간 통역</h2>

      <div className="flex flex-wrap gap-3">
        <button
          onClick={() => open('ko-en')}
          disabled={opening !== null}
          className="rounded bg-gray-900 px-5 py-3 text-sm font-medium text-white disabled:opacity-50"
        >
          {opening === 'ko-en' ? '여는 중...' : '한→영 시작'}
        </button>
        <button
          onClick={() => open('en-ko')}
          disabled={opening !== null}
          className="rounded border border-gray-900 px-5 py-3 text-sm font-medium text-gray-900 disabled:opacity-50"
        >
          {opening === 'en-ko' ? '여는 중...' : '영→한 시작'}
        </button>
        <button
          onClick={() => open('ko-bn')}
          disabled={opening !== null}
          className="rounded border border-gray-900 px-5 py-3 text-sm font-medium text-gray-900 disabled:opacity-50"
        >
          {opening === 'ko-bn' ? '여는 중...' : '한→벵골어 시작'}
        </button>
        <button
          onClick={() => open('ko-to')}
          disabled={opening !== null}
          className="rounded border border-gray-900 px-5 py-3 text-sm font-medium text-gray-900 disabled:opacity-50"
        >
          {opening === 'ko-to' ? '여는 중...' : '한→통가어 시작'}
        </button>
      </div>
      {error && <p className="mt-3 text-sm text-red-600">{error}</p>}

      <ul className="mt-6 list-disc space-y-1 pl-5 text-sm text-gray-600">
        <li>조작 창이 새 탭으로 열립니다. 마이크 사용을 <b>허용</b>하세요.</li>
        <li>설교가 끝날 때까지 화면이 꺼지지 않게 하고, 휴대폰이면 충전기에 연결해 두세요.</li>
        <li>
          성도들은 <span className="font-mono">{PUBLIC_URL}</span> (주보 QR)로 자막을 봅니다.
        </li>
        <li>
          <b>한→벵골어</b>로 열면 같은 주소에 벵골어 자막과 음성이 나옵니다(벵골어 성도 휴대폰용). 예배당 스크린의
          한→영은 STLC 로컬 프로그램으로 띄웁니다.
        </li>
        <li>
          <b>한→통가어</b>도 같은 주소에 통가어 자막이 나옵니다(음성은 없음). 정확도를 위해 더 느린 번역 모델을 써서
          자막이 한→영보다 1~2초쯤 늦게 뜹니다.
        </li>
      </ul>

      <ManuscriptPanel />
    </div>
  )
}
