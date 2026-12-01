export type SupportValue = string | boolean

export interface SupportRow {
  label: string
  values: [SupportValue, SupportValue, SupportValue]
}

export interface SupportPrice {
  monthly: string
  annual: string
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
    price: { monthly: '$1,280', annual: '$12,800', annualMonths: 10 }
  },
  {
    name: 'Production',
    price: { monthly: '$3,980', annual: '$39,800', annualMonths: 10 },
    featured: true
  },
  {
    name: 'Dedicated',
    price: { monthly: '$9,980', annual: '$99,800', annualMonths: 10 }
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
