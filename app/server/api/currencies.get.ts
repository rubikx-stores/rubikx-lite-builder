// Currency options for the navbar currency selector, read like rubikx-lite
// app/utils/currency.ts resolveCurrencyContext: options come from
// ResCompany.headlessCurrencyIds (see rubikx-lite getWebsite.ts); switching is
// offered whenever headlessCurrencyIds has any value; the default pricelist
// currency is preselected when present.
const CURRENCY_COOKIE = 'rbx_currency'
const GRAPHQL_QUERY = `
query RubikxCurrencies {
  ResCompany {
    id
    defaultPricelistId { id currencyId { id name symbol position } }
    headlessCurrencyIds { id name symbol position }
  }
}
`
export default defineEventHandler(async (event) => {
  const config = useRuntimeConfig(event)
  if (!config.odooBaseUrl) throw createError({ statusCode: 500, message: 'ODOO_BASE_URL is not configured' })
  const { companyId: companyIdParam } = getQuery(event) as { companyId?: string }
  const companyId = companyIdParam ? Number(companyIdParam)
    : config.odooCompanyId ? Number(config.odooCompanyId)
    : undefined
  // A non-numeric id would silently drop the company filter and return
  // another company's currencies.
  if (companyId !== undefined && !(Number.isInteger(companyId) && companyId > 0)) {
    throw createError({ statusCode: 400, message: 'companyId must be a positive integer' })
  }
  const token = getCookie(event, 'rb_auth_token') ?? config.odooGraphqlApiKey ?? ''
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    accept: 'application/json',
    Authorization: `Bearer ${token}`,
  }
  if (config.odooAccessToken) {
    headers['Cookie'] = `access_token=${config.odooAccessToken}; frontend_lang=en_US`
  }
  const response = await fetch(`${config.odooBaseUrl}/graphql`, {
    method: 'POST',
    headers,
    body: JSON.stringify({
      query: GRAPHQL_QUERY,
      variables: companyId ? { context: { allowed_company_ids: [companyId] } } : {},
    }),
  })
  if (!response.ok) {
    throw createError({ statusCode: response.status, message: `Odoo error: ${response.statusText}` })
  }
  const json = await response.json()
  if (json?.errors) {
    console.error('[currencies] GraphQL errors:', JSON.stringify(json.errors))
    throw createError({ statusCode: 502, message: `Odoo GraphQL error: ${json.errors?.[0]?.message ?? 'unknown'}` })
  }
  // Odoo nests the result under the operation name:
  // { data: { RubikxCurrencies: { totalCount, ResCompany: [...] } } }
  const inner = json?.data?.RubikxCurrencies?.ResCompany
    ?? json?.data?.ResCompany?.ResCompany
    ?? json?.data?.ResCompany
  const companies: any[] = Array.isArray(inner) ? inner : inner ? [inner] : []
  // Without allowed_company_ids Odoo may return several companies. When a
  // company was requested, only that one counts: falling back to another
  // company would show the wrong currencies.
  const company = companyId
    ? companies.find(c => Number(c?.id) === companyId)
    : companies[0]

  const list: Array<{ id: number, name: string, symbol: string, position: string }> =
    Array.isArray(company?.headlessCurrencyIds)
      ? company.headlessCurrencyIds.filter((c: any) => c && Number.isFinite(Number(c.id)) && typeof c.name === 'string')
      : []
  const baseId = Number(company?.defaultPricelistId?.currencyId?.id)
  const base = Number.isFinite(baseId) ? list.find(c => Number(c.id) === baseId) : undefined
  if (!list.length) {
    return {
      enabled: false,
      selectedId: null,
      currencies: [],
      reason: !company
        ? companyId
          ? `Company ${companyId} not returned by Odoo (no access with this token?)`
          : 'No company returned by Odoo'
        : `Company ${company.id} has no headlessCurrencyIds${companyId ? '' : ' (no companyId given; pass ?companyId= or set ODOO_COMPANY_ID)'}`,
    }
  }

  const wanted = Number(getCookie(event, CURRENCY_COOKIE))
  const selected = list.find(c => Number(c.id) === wanted) ?? base ?? list[0]!
  return {
    enabled: true,
    selectedId: Number(selected.id),
    currencies: list.map(c => ({ id: Number(c.id), name: c.name, symbol: c.symbol, position: c.position })),
  }
})
