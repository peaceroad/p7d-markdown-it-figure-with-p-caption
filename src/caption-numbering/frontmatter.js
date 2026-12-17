// Hosts supply parsed YAML. A literal dotted key and its nested form name the same field.
export const readCaptionField = (meta, field) => {
  if (!meta) return undefined
  const source = field === 'source'
  const key = source ? 'caption.source' : 'caption.label.' + field
  const parent = source ? meta.caption : meta.caption?.label
  const nested = parent && Object.hasOwn(parent, field)
  if (!Object.hasOwn(meta, key)) return nested ? parent[field] : undefined
  if (nested) throw new TypeError(key + ' is defined more than once.')
  return meta[key]
}
