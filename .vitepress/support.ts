export type SupportValue = string | boolean

export interface SupportRow {
  label: string
  value: SupportValue
}

export interface SupportAmount {
  cny: number
  usd: number
}

export interface SupportPrice {
  monthly: SupportAmount
  annual: SupportAmount
  annualMonths: number
}

export interface SupportPlan {
  name: string
  price: SupportPrice
}

export interface SupportWindow {
  start: number
  end: number
}

export type Translate = (text: string) => string

export const SUPPORT_PLAN: SupportPlan = {
  name: 'Enterprise Support',
  price: {
    monthly: { cny: 1980, usd: 299 },
    annual: { cny: 19800, usd: 2990 },
    annualMonths: 10
  }
}

export const SUPPORT_WINDOWS: SupportWindow[] = [
  { start: 10, end: 16 },
  { start: 21, end: 23 }
]

export const supportDiscountLabel = (price: SupportPrice, tr: Translate) =>
  `${tr('Save')} ${12 - price.annualMonths} ${tr('months')}`

export const SUPPORT_ROWS: SupportRow[] = [
  { label: 'Coverage', value: 'Up to 3 production apps' },
  { label: 'Support hours', value: '10:00–16:00 and 21:00–23:00 Beijing time' },
  { label: 'First response', value: 'Within 2 business hours' },
  { label: 'Expert sessions', value: '2 per year, 1 hour each' },
  { label: 'Priority triage', value: true },
  { label: 'Security notice', value: 'Advance notice and mitigation' },
  { label: 'Maintenance', value: 'Official 12-month policy' }
]
