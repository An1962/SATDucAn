export function SearchFields({ value, change }: { value: string[]; change: (v: string[]) => void }) {
  return (
    <div className="bar col-span-full text-sm">
      <b>{value.length ? 'Tìm trong' : 'Tìm tất cả'}</b>
      {Object.entries({
        prompt: 'Đề bài',
        options: 'Phương án',
        answer: 'Đáp án đúng',
        solution: 'Lời giải',
        skill: 'Kỹ năng',
      }).map(([k, v]) => (
        <label key={k}>
          <input
            type="checkbox"
            checked={value.includes(k)}
            onChange={(e) => change(e.target.checked ? [...value, k] : value.filter((x) => x !== k))}
          />{' '}
          {v}
        </label>
      ))}
    </div>
  );
}
