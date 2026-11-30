import { useQuery } from '@tanstack/react-query'
import { supabase } from '../lib/supabase'

/** 메일 인증까지 마치고 승인을 기다리는 회원 수. 회원 관리 메뉴 옆에 띄운다. */
export const PENDING_MEMBERS_KEY = ['pending-members-count']

export function usePendingMembersCount() {
  return useQuery({
    queryKey: PENDING_MEMBERS_KEY,
    queryFn: async () => {
      const { count, error } = await supabase
        .from('profiles')
        .select('id', { count: 'exact', head: true })
        .eq('role', 'member')
        .is('approved_at', null)
      if (error) throw error
      return count ?? 0
    },
    refetchInterval: 60_000,
    refetchOnWindowFocus: true,
  })
}
