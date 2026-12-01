<script setup lang="ts">
import SupportMark from './SupportMark.vue'
import { useI18n } from '../i18n'
import {
  SUPPORT_ITEM_LABEL,
  SUPPORT_PLANS,
  SUPPORT_PRICE_LABEL,
  SUPPORT_ROWS,
  supportDiscountLabel,
  type SupportPrice
} from '../../support'

const { tr, formatPrice } = useI18n()

const annualNote = (price: SupportPrice) =>
  `${tr('Billed annually')} ${formatPrice(price.annual)} (${supportDiscountLabel(price, tr)})`
</script>

<template>
  <table>
    <thead>
      <tr>
        <th>{{ tr(SUPPORT_ITEM_LABEL) }}</th>
        <th v-for="plan in SUPPORT_PLANS" :key="plan.name">{{ tr(plan.name) }}</th>
      </tr>
    </thead>
    <tbody>
      <tr class="support-price-row">
        <td>{{ tr(SUPPORT_PRICE_LABEL) }}</td>
        <td v-for="plan in SUPPORT_PLANS" :key="`${plan.name}-price`">
          <strong>{{ formatPrice(plan.price.monthly) }}</strong> {{ tr('per month') }}
          <span class="support-price-annual">
            {{ annualNote(plan.price) }}
          </span>
        </td>
      </tr>
      <tr v-for="row in SUPPORT_ROWS" :key="row.label">
        <td>{{ tr(row.label) }}</td>
        <td v-for="(value, i) in row.values" :key="i">
          <SupportMark v-if="typeof value === 'boolean'" :value="value" />
          <template v-else>{{ tr(value) }}</template>
        </td>
      </tr>
    </tbody>
  </table>
</template>

<style scoped>
.support-price-row strong {
  white-space: nowrap;
}

.support-price-annual {
  display: block;
  margin-top: 4px;
  font-size: 12px;
  line-height: 18px;
  color: var(--g-grey);
}
</style>
