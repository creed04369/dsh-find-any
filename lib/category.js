/**
 * Type categories: the `category` parameter's filtering and labelling.
 *
 * Kept dependency-free on purpose (only `../merge.js` shapes flow through it),
 * so the filtering can be unit-tested without the harness's tool runtime.
 *
 * The ecosystem's data is messy: only dsh.works publishes real TYPE tags
 * (`plugin` / `skill` / `bundle` / `tool` / `theme`); every other catalog's
 * `category` field is a functional area (lanshu: `tools`/`ui`/…), a run level
 * (radar), or a keyword (npm). Filtering therefore has to be permissive —
 * anything that is not a known type marker counts as "plugin-ish".
 *
 * @module dsh-find-any/category
 */

/**
 * Type markers that mean "not an ordinary plugin".
 *
 * Only entries carrying one of these (without `plugin`) are excluded from the
 * default `plugin` view. Every OTHER category value stays in the plugin pool
 * exactly as before.
 */
export const NON_PLUGIN_TYPES = new Set(['skill', 'bundle', 'tool', 'theme'])

/** `plugin` (default) | `skill` | `mcp` | `all`; anything unknown → `plugin`. */
export function normalizeCategory (value) {
  if (value === 'skill' || value === 'mcp' || value === 'all') return value
  return 'plugin'
}

/**
 * MCP signal for the `mcp` category.
 *
 * DSH has no MCP registry: an MCP server is connected as a bundle, so every
 * MCP-capable entry lives inside the plugin pool. The `mcp` view therefore
 * keeps the plugin pool and filters it by this signal — name, repo, npm name,
 * description or topics naming MCP / Model Context Protocol. Type-tagged
 * non-plugin entries (skills etc.) are still excluded.
 */
const MCP_SIGNAL_RE = /\bmcp\b|model context protocol/i

export function mcpSignal (item) {
  const text = [
    item.name,
    item.repo,
    item.npm,
    item.description?.en,
    item.description?.zh,
    ...(item.topics ?? []),
  ].filter((part) => typeof part === 'string' && part !== '').join(' ')
  return MCP_SIGNAL_RE.test(text)
}

/**
 * Apply the requested category to the merged pool, in place.
 *
 * Runs AFTER merging and BEFORE ranking, so the reported `matched` count is
 * the size of the pool that was actually ranked — the model can tell "no
 * skills exist" from "skills were filtered out and then nothing matched".
 * `mcp` rows get `mcpSignal: true` so the renderer can badge them.
 */
export function filterByCategory (entries, category) {
  if (category === 'all') return entries
  if (category === 'skill') {
    return entries.filter((item) => Array.isArray(item.categories) && item.categories.includes('skill'))
  }
  if (category === 'mcp') {
    return entries.filter((item) => {
      const categories = Array.isArray(item.categories) ? item.categories : []
      if (categories.includes('mcp')) { item.mcpSignal = true; return true }
      if (categories.some((c) => NON_PLUGIN_TYPES.has(c))) return false
      if (mcpSignal(item)) { item.mcpSignal = true; return true }
      return false
    })
  }
  // plugin: keep everything that is not explicitly type-tagged as something else.
  return entries.filter((item) => {
    const categories = Array.isArray(item.categories) ? item.categories : []
    if (categories.includes('plugin')) return true
    return !categories.some((c) => NON_PLUGIN_TYPES.has(c))
  })
}

/** One human badge per entry: its type marker, or `mcp` for signal matches. */
export function categoryBadge (item) {
  if (item.mcpSignal === true) return 'mcp'
  // Render may hand us the output contract's projection, which does not carry
  // `categories`; a badge is cosmetic and must never crash the answer.
  if (!Array.isArray(item.categories)) return null
  for (const type of NON_PLUGIN_TYPES) {
    if (item.categories.includes(type)) return type
  }
  return null
}
