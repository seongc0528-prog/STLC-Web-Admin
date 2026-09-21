import { CrudPage } from '../components/CrudPage'

export function EducationPage() {
  return (
    <CrudPage
      table="education_materials"
      title="교육 자료 (직분자 제자훈련 · 대학청년 · 주일학교)"
      fields={[
        {
          key: 'category',
          label: '구분',
          type: 'select',
          required: true,
          options: [
            { value: 'officer_training', label: '직분자 제자훈련' },
            { value: 'young_adult', label: '대학청년' },
            { value: 'sunday_school', label: '주일학교' },
          ],
          help: '고른 구분에 해당하는 교육 메뉴에서만 보입니다.',
        },
        { key: 'title', label: '제목', type: 'text', required: true },
        { key: 'description', label: '설명', type: 'textarea' },
        {
          key: 'file_url',
          label: '자료 파일',
          type: 'file',
          bucket: 'admin-only-uploads',
          help: '로그인한 성도만 열 수 있는 메뉴에 올라갑니다.',
        },
        {
          key: 'material_date',
          label: '자료 날짜',
          type: 'date',
          help: '강의일·주차 날짜. 비워 두면 홈페이지가 등록일을 보여 줍니다.',
        },
        { key: 'sort_order', label: '정렬 순서', type: 'number', help: '작은 수가 위로 옵니다. 비우면 0.' },
        { key: 'is_active', label: '게시 여부', type: 'boolean' },
      ]}
    />
  )
}
