import { useEffect, useState } from 'react'
import { supabase } from '../lib/supabase'
import { addDays, churchEndOfDay, churchToday, toChurchDate, upcomingSunday } from '../lib/date'

/** 번역 엔진(0.5.0+)이 돌려주는 원고 상태. live-manuscript Edge Function이 그대로 전달한다. */
type Manuscript = {
  ok?: boolean
  none?: boolean
  title?: string
  passage?: string | null
  cited?: string[]
  keywords?: string[]
  chars?: number
  used_chars?: number
  truncated?: boolean
  source?: string
  expires_at?: string
  uploaded_at?: string
  applies?: 'now' | 'next_room'
  warning?: string
  text?: string
  error?: string
  offline?: boolean
}

const MAX_CHARS = 20000 // 엔진이 번역에 쓰는 글자 수. 넘는 부분은 잘린다
const MAX_FILE_BYTES = 2 * 1024 * 1024
const FILE_TYPES = ['txt', 'docx', 'hwpx', 'hwp']
const SOURCE_LABEL: Record<string, string> = {
  text: '붙여넣기',
  txt: 'txt 파일',
  docx: 'Word 파일',
  hwpx: '한글(hwpx) 파일',
  hwp: '한글(hwp) 파일',
}

async function callManuscript(body: Record<string, unknown>): Promise<Manuscript> {
  const { data, error } = await supabase.functions.invoke('live-manuscript', { body })
  if (error) {
    // 401/403 등: 본문의 error를 꺼낸다
    const detail = await (error as { context?: Response }).context?.json?.().catch(() => null)
    return { error: detail?.error ?? error.message }
  }
  return data as Manuscript
}

function readAsBase64(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader()
    reader.onload = () => resolve(String(reader.result).split(',', 2)[1] ?? '')
    reader.onerror = () => reject(reader.error)
    reader.readAsDataURL(file)
  })
}

function formatDateTime(iso?: string) {
  if (!iso) return ''
  return new Intl.DateTimeFormat('ko-KR', {
    timeZone: 'Australia/Sydney',
    month: 'numeric',
    day: 'numeric',
    weekday: 'short',
    hour: 'numeric',
    minute: '2-digit',
  }).format(new Date(iso))
}

/**
 * 이번 주 설교 원고 (한→영 통역 참고용).
 * 원고는 번역 엔진 서버에 하나만 보관되고, 새로 올리면 이전 원고를 대신한다.
 * 자막에 그대로 나가지 않고, 이름·용어·성경 인용을 바로잡는 데만 쓰인다.
 */
export function ManuscriptPanel() {
  const [current, setCurrent] = useState<Manuscript | null>(null)
  const [loading, setLoading] = useState(true)
  const [busy, setBusy] = useState<'save' | 'delete' | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [notice, setNotice] = useState<string | null>(null)

  const [mode, setMode] = useState<'text' | 'file'>('text')
  const [text, setText] = useState('')
  const [file, setFile] = useState<File | null>(null)
  const [expires, setExpires] = useState(upcomingSunday)
  const [showText, setShowText] = useState(false)

  const today = churchToday()
  const maxDate = addDays(today, 30)

  useEffect(() => {
    let cancelled = false
    callManuscript({ action: 'get' }).then((r) => {
      if (cancelled) return
      setLoading(false)
      if (r.error) setError(r.error)
      else setCurrent(r.none ? null : r)
    })
    return () => {
      cancelled = true
    }
  }, [])

  function pickFile(f: File | null) {
    setError(null)
    if (!f) return setFile(null)
    const ext = f.name.split('.').pop()?.toLowerCase() ?? ''
    if (!FILE_TYPES.includes(ext)) {
      setFile(null)
      return setError(`지원하지 않는 형식입니다. ${FILE_TYPES.join(', ')} 파일을 올리세요.`)
    }
    if (f.size > MAX_FILE_BYTES) {
      setFile(null)
      return setError('파일이 2MB보다 큽니다. 한글에서 전체 복사해 붙여넣기로 올리세요.')
    }
    setFile(f)
  }

  async function save() {
    setError(null)
    setNotice(null)
    if (!expires || expires < today || expires > maxDate) {
      return setError('적용 기한은 오늘부터 30일 안으로 고르세요.')
    }
    const body: Record<string, unknown> = { action: 'put', expires_at: churchEndOfDay(expires) }
    if (mode === 'text') {
      if (!text.trim()) return setError('원고를 붙여넣으세요.')
      body.text = text
    } else {
      if (!file) return setError('파일을 고르세요.')
      try {
        body.file = { name: file.name, data: await readAsBase64(file) }
      } catch {
        return setError('파일을 읽지 못했습니다.')
      }
    }
    setBusy('save')
    const r = await callManuscript(body)
    setBusy(null)
    if (r.error) return setError(r.error)
    setCurrent(r)
    setShowText(false)
    setText('')
    setFile(null)
    setNotice(
      r.applies === 'now'
        ? '저장했습니다. 지금 열려 있는 통역에 바로 적용됩니다. 인식 키워드는 조작 창에서 일시정지 후 다시 시작하면 적용됩니다.'
        : '저장했습니다. 다음에 통역을 시작할 때 적용됩니다.',
    )
    // 저장 응답에는 원문이 없으므로 미리보기용으로 한 번 더 읽는다
    const full = await callManuscript({ action: 'get' })
    if (!full.error && !full.none) setCurrent(full)
  }

  async function remove() {
    if (!confirm('적용 중인 원고를 지울까요? 다음 통역부터 원고 없이 번역합니다.')) return
    setError(null)
    setNotice(null)
    setBusy('delete')
    const r = await callManuscript({ action: 'delete' })
    setBusy(null)
    if (r.error) return setError(r.error)
    setCurrent(null)
    setNotice('원고를 지웠습니다.')
  }

  const over = text.length > MAX_CHARS

  return (
    <section className="mt-10 border-t border-gray-200 pt-6">
      <h3 className="text-lg font-semibold text-gray-900">이번 주 설교 원고 (한→영)</h3>
      <p className="mt-1 text-sm text-gray-600">
        원고를 넣어 두면 번역기가 이름, 용어, 성경 인용을 바로잡는 데 참고합니다. 자막에 원고가 그대로 나가지는
        않습니다. 새로 올리면 이전 원고를 대신하고, 기한이 지나면 자동으로 지워집니다.
      </p>

      {/* 지금 적용 중인 원고 */}
      <div className="mt-4 rounded border border-gray-200 bg-gray-50 p-4 text-sm">
        {loading ? (
          <p className="text-gray-500">원고 상태를 확인하는 중...</p>
        ) : current ? (
          <>
            <p className="font-medium text-gray-900">📄 {current.title || '(제목 없음)'}</p>
            <dl className="mt-2 grid grid-cols-[6rem_1fr] gap-x-3 gap-y-1 text-gray-700">
              <dt className="text-gray-500">본문</dt>
              <dd>{current.passage ?? '찾지 못함 (서버의 기본 본문을 씁니다)'}</dd>
              {current.cited && current.cited.length > 0 && (
                <>
                  <dt className="text-gray-500">인용 구절</dt>
                  <dd>{current.cited.join(', ')}</dd>
                </>
              )}
              <dt className="text-gray-500">인식 키워드</dt>
              <dd>{current.keywords?.length ? current.keywords.join(', ') : '없음'}</dd>
              <dt className="text-gray-500">글자 수</dt>
              <dd>
                {current.chars?.toLocaleString()}자
                {current.truncated && (
                  <span className="text-amber-700"> (앞 {current.used_chars?.toLocaleString()}자만 사용)</span>
                )}
                {current.source && <span className="text-gray-500"> · {SOURCE_LABEL[current.source] ?? current.source}</span>}
              </dd>
              <dt className="text-gray-500">올린 시각</dt>
              <dd>{formatDateTime(current.uploaded_at)}</dd>
              <dt className="text-gray-500">적용 기한</dt>
              <dd>{current.expires_at ? `${toChurchDate(current.expires_at)}까지` : ''}</dd>
            </dl>
            {current.warning && <p className="mt-2 text-amber-700">⚠ {current.warning}</p>}
            <div className="mt-3 flex flex-wrap gap-3">
              {current.text && (
                <button type="button" onClick={() => setShowText((v) => !v)} className="text-gray-700 underline">
                  {showText ? '읽힌 글 닫기' : '읽힌 글 보기'}
                </button>
              )}
              <button
                type="button"
                onClick={remove}
                disabled={busy !== null}
                className="text-red-600 underline disabled:opacity-50"
              >
                {busy === 'delete' ? '지우는 중...' : '원고 지우기'}
              </button>
            </div>
            {showText && current.text && (
              <pre className="mt-3 max-h-80 overflow-auto whitespace-pre-wrap rounded border border-gray-200 bg-white p-3 font-sans text-gray-800">
                {current.text}
              </pre>
            )}
          </>
        ) : (
          <p className="text-gray-600">적용 중인 원고가 없습니다.</p>
        )}
      </div>

      {/* 새 원고 올리기 */}
      <div className="mt-6">
        <div className="mb-3 flex gap-2 text-sm">
          {(['text', 'file'] as const).map((m) => (
            <button
              key={m}
              type="button"
              onClick={() => {
                setMode(m)
                setError(null)
              }}
              className={`rounded px-3 py-1.5 ${mode === m ? 'bg-gray-900 text-white' : 'border border-gray-300 text-gray-700'}`}
            >
              {m === 'text' ? '붙여넣기' : '파일 올리기'}
            </button>
          ))}
        </div>

        {mode === 'text' ? (
          <>
            <textarea
              value={text}
              onChange={(e) => setText(e.target.value)}
              rows={10}
              placeholder="한글이나 Word에서 원고 전체를 선택(Ctrl+A)해 복사한 뒤 여기에 붙여넣으세요. 첫 줄에 설교 제목과 본문(예: 고후6:1-10)이 있으면 본문을 자동으로 찾습니다."
              className="w-full rounded border border-gray-300 p-3 text-sm"
            />
            <p className={`mt-1 text-xs ${over ? 'text-amber-700' : 'text-gray-500'}`}>
              {text.length.toLocaleString()}자
              {over && ` · ${MAX_CHARS.toLocaleString()}자를 넘는 부분은 번역에 쓰이지 않습니다`}
            </p>
          </>
        ) : (
          <div className="text-sm">
            <input
              type="file"
              accept=".txt,.docx,.hwpx,.hwp"
              onChange={(e) => pickFile(e.target.files?.[0] ?? null)}
              className="block w-full cursor-pointer rounded border border-dashed border-gray-300 p-3 text-sm text-gray-600 file:mr-3 file:cursor-pointer file:rounded file:border file:border-gray-400 file:bg-white file:px-4 file:py-2 file:font-medium file:text-gray-900 hover:file:bg-gray-100"
            />
            <p className="mt-1 text-xs text-gray-500">
              txt, docx, hwpx, hwp · 2MB까지. 암호가 걸렸거나 배포용으로 저장한 한글 파일은 읽지 못하니, 그때는
              붙여넣기로 올리세요.
            </p>
          </div>
        )}

        <div className="mt-4 flex flex-wrap items-end gap-4 text-sm">
          <label className="block">
            <span className="mb-1 block text-gray-700">적용 기한 (그날 밤까지)</span>
            <input
              type="date"
              value={expires}
              min={today}
              max={maxDate}
              onChange={(e) => setExpires(e.target.value)}
              className="rounded border border-gray-300 px-3 py-2"
            />
          </label>
          <button
            type="button"
            onClick={save}
            disabled={busy !== null}
            className="rounded bg-gray-900 px-5 py-2.5 font-medium text-white disabled:opacity-50"
          >
            {busy === 'save' ? '저장하는 중... (최대 30초)' : current ? '원고 바꾸기' : '원고 저장'}
          </button>
        </div>

        {error && <p className="mt-3 text-sm text-red-600">{error}</p>}
        {notice && <p className="mt-3 text-sm text-green-700">{notice}</p>}
      </div>
    </section>
  )
}
