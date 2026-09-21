import { CrudPage } from '../components/CrudPage'
import { nearestSunday } from '../lib/date'

export function PraisePage() {
  return (
    <CrudPage
      table="praise_setlists"
      title="찬양 콘티"
      orderBy="service_date"
      createLabel="+ 새 콘티 올리기"
      fields={[
        { key: 'service_date', label: '찬양한 주일', type: 'date', required: true, defaultValue: nearestSunday },
        {
          key: 'title',
          label: '제목',
          type: 'text',
          help: '비워 두면 홈페이지에 "2026년 9월 20일 찬양"처럼 날짜가 제목으로 나옵니다.',
        },
        {
          key: 'songs',
          label: '찬양곡 목록',
          type: 'textarea',
          rows: 8,
          help: '한 줄에 한 곡씩 적습니다. 앞에 붙인 번호나 "-"는 홈페이지에서 알아서 떼어 냅니다.',
        },
        {
          key: 'file_url',
          label: '콘티 파일',
          type: 'file',
          bucket: 'public-assets',
          help: 'PDF·PPT·이미지 모두 올릴 수 있습니다. 홈페이지에서 보기·다운로드가 됩니다.',
        },
        { key: 'is_active', label: '게시 여부', type: 'boolean' },
      ]}
    />
  )
}
