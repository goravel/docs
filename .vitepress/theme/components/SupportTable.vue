<script setup lang="ts">
import SupportMark from './SupportMark.vue'
import {
  SUPPORT_ITEM_LABEL,
  SUPPORT_PLANS,
  SUPPORT_PRICE_LABEL,
  SUPPORT_SHARED_LABEL,
  SUPPORT_SHARED_ROWS,
  SUPPORT_TIER_ROWS,
  supportDiscountLabel,
  type SupportPrice
} from '../../support'

const annualNote = (price: SupportPrice) =>
  `年付 ${price.annual}（${supportDiscountLabel(price)}）`
</script>

<template>
  <table>
    <thead>
      <tr>
        <th>{{ SUPPORT_ITEM_LABEL }}</th>
        <th v-for="plan in SUPPORT_PLANS" :key="plan.name">{{ plan.name }}</th>
      </tr>
    </thead>
    <tbody>
      <tr class="support-price-row">
        <td>{{ SUPPORT_PRICE_LABEL }}</td>
        <td v-for="plan in SUPPORT_PLANS" :key="`${plan.name}-price`">
          <strong>{{ plan.price.monthly }}</strong> / 月
          <span class="support-price-annual">
            {{ annualNote(plan.price) }}
          </span>
        </td>
      </tr>
      <tr v-for="row in SUPPORT_TIER_ROWS" :key="row.label">
        <td>{{ row.label }}</td>
        <td v-for="(value, i) in row.values" :key="i">
          <SupportMark v-if="typeof value === 'boolean'" :value="value" />
          <template v-else>{{ value }}</template>
        </td>
      </tr>
    </tbody>
  </table>

  <div class="support-shared">
    <p class="support-shared-title">{{ SUPPORT_SHARED_LABEL }}</p>
    <ul class="support-shared-list">
      <li
        v-for="row in SUPPORT_SHARED_ROWS"
        :key="row.label"
        class="support-shared-item"
      >
        <SupportMark
          v-if="typeof row.values[0] === 'boolean'"
          :value="row.values[0] === true"
        />
        <span v-else>{{ row.values[0] }}</span>
        <span class="support-shared-label">{{ row.label }}</span>
      </li>
    </ul>
  </div>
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

/* lines up with the 服务项 column, the same bleed the table uses */
.support-shared {
  display: flex;
  flex-wrap: wrap;
  align-items: baseline;
  gap: 4px 28px;
  margin: 0 calc(var(--g-right) * -1) 0 calc(var(--g-left) * -1);
  padding: 0 var(--g-right) 0 var(--g-left);
}

.support-shared-title {
  margin: 0;
  font-size: 15px;
  line-height: 24px;
  color: var(--g-grey);
}

.support-shared-list {
  display: flex;
  flex-wrap: wrap;
  gap: 4px 28px;
  margin: 0;
  padding: 0;
  list-style: none;
}

.support-shared-item {
  display: flex;
  align-items: center;
  gap: 6px;
  font-size: 15px;
  line-height: 24px;
  color: var(--g-ink);
}

.support-shared-label {
  color: var(--g-grey);
}
</style>
