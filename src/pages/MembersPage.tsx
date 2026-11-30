import { useQueryClient } from '@tanstack/react-query'
import { PENDING_MEMBERS_KEY } from '../hooks/usePendingMembersCount'
import { useCrud } from '../hooks/useCrud'

type Profile = {
  id: string
  name: string
  email: string
  phone: string | null
  role: 'member' | 'admin'
  is_active: boolean
  /** 관리자가 승인한 때. 비어 있으면 승인 대기 — 웹사이트 성도 마당이 열리지 않는다. */
  approved_at: string | null
  created_at: string
}

const isPending = (m: Profile) => m.role !== 'admin' && !m.approved_at

export function MembersPage() {
  const { list, update: crudUpdate } = useCrud<Profile>('profiles')
  const queryClient = useQueryClient()
  // 승인·취소하면 메뉴 옆 대기 인원 숫자도 바로 맞춘다
  const update = {
    ...crudUpdate,
    mutate: (vars: Parameters<typeof crudUpdate.mutate>[0]) =>
      crudUpdate.mutate(vars, {
        onSuccess: () => queryClient.invalidateQueries({ queryKey: PENDING_MEMBERS_KEY }),
      }),
  }
  // 승인 대기를 맨 위로
  const members = [...(list.data ?? [])].sort((a, b) => Number(isPending(b)) - Number(isPending(a)))
  const pendingCount = members.filter(isPending).length

  return (
    <div>
      <h2 className="mb-1 text-xl font-semibold text-gray-900">회원 관리</h2>
      <p className="mb-4 text-sm text-gray-500">
        새로 가입한 사람은 <b>승인</b>해야 웹사이트의 성도 마당(행사 사진·간증·자료실 등)을 볼 수 있습니다.
        활성을 끄면 성도 마당 이용이 중지됩니다.
      </p>
      {pendingCount > 0 && (
        <p className="mb-4 rounded bg-amber-50 px-3 py-2 text-sm text-amber-800">
          승인 대기 {pendingCount}명
        </p>
      )}
      {list.isLoading && <p className="text-sm text-gray-400">불러오는 중...</p>}
      {update.error && <p className="mb-2 text-sm text-red-600">저장하지 못했습니다: {update.error.message}</p>}
      <table className="w-full text-left text-sm">
        <thead>
          <tr className="border-b border-gray-200 text-gray-500">
            <th className="px-2 py-2">이름</th>
            <th className="px-2 py-2">이메일</th>
            <th className="px-2 py-2">전화번호</th>
            <th className="px-2 py-2">승인</th>
            <th className="px-2 py-2">권한</th>
            <th className="px-2 py-2">활성</th>
            <th className="px-2 py-2">가입일</th>
          </tr>
        </thead>
        <tbody>
          {members.map((m) => (
            <tr key={m.id} className={`border-b border-gray-100 ${isPending(m) ? 'bg-amber-50/60' : ''}`}>
              <td className="px-2 py-2">{m.name}</td>
              <td className="px-2 py-2">{m.email}</td>
              <td className="px-2 py-2">{m.phone}</td>
              <td className="px-2 py-2">
                {isPending(m) ? (
                  <button
                    onClick={() =>
                      update.mutate({ id: m.id, values: { approved_at: new Date().toISOString() } })
                    }
                    disabled={update.isPending}
                    className="rounded bg-green-700 px-3 py-1 text-xs font-medium text-white disabled:opacity-50"
                  >
                    승인
                  </button>
                ) : m.approved_at ? (
                  <span className="flex items-center gap-2 text-xs text-gray-500">
                    {new Date(m.approved_at).toLocaleDateString()}
                    {m.role !== 'admin' && (
                      <button
                        onClick={() => {
                          if (confirm(`${m.name} 님의 승인을 취소할까요? 성도 마당이 다시 닫힙니다.`))
                            update.mutate({ id: m.id, values: { approved_at: null } })
                        }}
                        className="text-gray-400 underline hover:text-red-600"
                      >
                        취소
                      </button>
                    )}
                  </span>
                ) : (
                  <span className="text-xs text-gray-400">관리자</span>
                )}
              </td>
              <td className="px-2 py-2">
                <select
                  value={m.role}
                  onChange={(e) =>
                    update.mutate({ id: m.id, values: { role: e.target.value as Profile['role'] } })
                  }
                  className="rounded border border-gray-300 px-2 py-1"
                >
                  <option value="member">member</option>
                  <option value="admin">admin</option>
                </select>
              </td>
              <td className="px-2 py-2">
                <input
                  type="checkbox"
                  checked={m.is_active}
                  onChange={(e) => update.mutate({ id: m.id, values: { is_active: e.target.checked } })}
                />
              </td>
              <td className="px-2 py-2">{new Date(m.created_at).toLocaleDateString()}</td>
            </tr>
          ))}
        </tbody>
      </table>
      {list.data?.length === 0 && <p className="py-6 text-center text-sm text-gray-400">회원이 없습니다.</p>}
    </div>
  )
}
