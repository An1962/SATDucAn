export function attendanceSummary(rows: { id: string; name: string; email: string; status: string }[]) {
  const map = new Map<
    string,
    {
      'Học sinh': string;
      Email: string;
      'Số buổi': number;
      'Tham dự': number;
      'Đi muộn': number;
      'Chuyên cần': string;
    }
  >();
  for (const r of rows) {
    const v = map.get(r.id) ?? {
      'Học sinh': r.name,
      Email: r.email,
      'Số buổi': 0,
      'Tham dự': 0,
      'Đi muộn': 0,
      'Chuyên cần': '',
    };
    v['Số buổi']++;
    if (['present', 'late'].includes(r.status)) v['Tham dự']++;
    if (r.status === 'late') v['Đi muộn']++;
    v['Chuyên cần'] = ((100 * v['Tham dự']) / v['Số buổi']).toFixed(1) + '%';
    map.set(r.id, v);
  }
  return [...map.values()];
}
