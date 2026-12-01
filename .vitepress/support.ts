export type SupportValue = string | boolean

export interface SupportRow {
  label: string
  values: [SupportValue, SupportValue, SupportValue]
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
  featured?: boolean
}

export type Translate = (text: string) => string

export const SUPPORT_ITEM_LABEL = 'Item'

export const SUPPORT_PRICE_LABEL = 'Price'

export const SUPPORT_PLANS: SupportPlan[] = [
  {
    name: 'Priority',
    price: {
      monthly: { cny: 1280, usd: 199 },
      annual: { cny: 12800, usd: 1990 },
      annualMonths: 10
    }
  },
  {
    name: 'Production',
    price: {
      monthly: { cny: 3980, usd: 599 },
      annual: { cny: 39800, usd: 5990 },
      annualMonths: 10
    },
    featured: true
  },
  {
    name: 'Dedicated',
    price: {
      monthly: { cny: 9980, usd: 1499 },
      annual: { cny: 99800, usd: 14990 },
      annualMonths: 10
    }
  }
]

export const supportDiscountLabel = (price: SupportPrice, tr: Translate) =>
  `${tr('Save')} ${12 - price.annualMonths} ${tr('months')}`

export const SUPPORT_ROWS: SupportRow[] = [
  {
    label: 'Coverage',
    values: ['1 production app', '3 production apps', '10 production apps']
  },
  {
    label: 'Support hours',
    values: ['5×8', '7×12', '7×24']
  },
  {
    label: 'First response',
    values: ['Within 2 hours', 'Within 2 hours', 'Within 2 hours']
  },
  {
    label: 'Technical review',
    values: ['1 per year', '3 per year', '6 per year']
  },
  {
    label: 'Upgrade assistance',
    values: ['1 per year', '2 per year', '4 per year']
  },
  {
    label: 'Expedited patch',
    values: [true, true, true]
  },
  {
    label: 'Maintenance extension',
    values: ['Official 12 months', '+6 months (18 total)', '+12 months (24 total)']
  }
]
