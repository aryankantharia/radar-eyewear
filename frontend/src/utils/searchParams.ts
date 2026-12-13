export function parseSearch(search: string): Record<string, string | string[]> {
  const params = new URLSearchParams(search);
  const result: Record<string,string | string[]> = Object.create(null);
  for(const key of params.keys()) {
    const values = params.getAll(key);
    result[key] = values.length === 1 ? values[0] : values;
  }
  return result;
}
export function stringifySearch(search: Record<string,unknown>): string {
  const params = new URLSearchParams();
  for(const [key,value] of Object.entries(search)) {
    for(const item of Array.isArray(value) ? value : [value]) if(item !== undefined && item !== null) params.append(key,String(item));
  }
  return params.size ? `?${params}` : '';
}
