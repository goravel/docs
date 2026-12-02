<script setup lang="ts">
import { computed } from 'vue'
import SupportMark from './SupportMark.vue'
import { useI18n } from '../i18n'
import {
  SUPPORT_COVERAGE,
  SUPPORT_PLAN,
  SUPPORT_ROWS,
  SUPPORT_WINDOWS,
  supportDiscountLabel,
  type SupportWindow
} from '../../support'

const { tr, formatPrice } = useI18n()

const TICKS = [0, 6, 12, 18, 24]

const hour = (h: number) => `${String(h).padStart(2, '0')}:00`

const trackLabel = computed(
  () =>
    `${tr('Support hours')}: ${SUPPORT_WINDOWS.map((w) => `${hour(w.start)}–${hour(w.end)}`).join(', ')}`
)

const blockStyle = (w: SupportWindow) => ({
  left: `${(w.start / 24) * 100}%`,
  width: `${((w.end - w.start) / 24) * 100}%`
})

// the end ticks sit on the edges, so they grow inwards instead of over the strip
const tickStyle = (t: number) => ({
  left: `${(t / 24) * 100}%`,
  transform: t === 0 ? 'none' : t === 24 ? 'translateX(-100%)' : 'translateX(-50%)'
})
</script>

<template>
  <section class="support-plan">
    <header class="support-head">
      <p class="support-eyebrow">{{ tr(SUPPORT_PLAN.name) }}</p>
      <p class="support-price">
        <strong>{{ formatPrice(SUPPORT_PLAN.price.monthly) }}</strong>
        <span class="support-per">{{ tr('per month') }}</span>
      </p>
      <p class="support-annual">
        {{ tr('Billed annually') }} {{ formatPrice(SUPPORT_PLAN.price.annual) }} ·
        {{ supportDiscountLabel(SUPPORT_PLAN.price, tr) }}
      </p>
      <a class="support-cta" href="#how-to-subscribe">{{ tr('Talk to us') }}</a>
    </header>

    <figure class="support-hours">
      <figcaption class="support-hours-head">
        <span>{{ tr('Support windows · Beijing time') }}</span>
        <span>{{ tr('8 hours a day') }}</span>
      </figcaption>
      <div class="support-track" role="img" :aria-label="trackLabel">
        <span
          v-for="w in SUPPORT_WINDOWS"
          :key="w.start"
          class="support-block"
          :style="blockStyle(w)"
        />
      </div>
      <div class="support-ticks" aria-hidden="true">
        <span v-for="t in TICKS" :key="t" class="support-tick" :style="tickStyle(t)">{{ t }}</span>
      </div>
      <p class="support-coverage">
        <template v-for="(c, i) in SUPPORT_COVERAGE" :key="c.region">
          <span v-if="i > 0"> · </span>{{ tr(c.region) }} {{ c.hours }}
        </template>
      </p>
    </figure>

    <dl class="support-rows">
      <div v-for="row in SUPPORT_ROWS" :key="row.label" class="support-row">
        <dt>{{ tr(row.label) }}</dt>
        <dd>
          <SupportMark v-if="typeof row.value === 'boolean'" :value="row.value" />
          <template v-else>{{ tr(row.value) }}</template>
        </dd>
      </div>
    </dl>
  </section>
</template>

<style scoped>
.support-plan {
  margin: 40px 0 8px;
}

.support-plan dl,
.support-plan dt,
.support-plan dd,
.support-plan p,
.support-plan figure {
  margin: 0;
  padding: 0;
  border: 0;
}

.support-eyebrow {
  font-family: var(--vp-font-family-mono);
  font-size: 12px;
  line-height: 18px;
  letter-spacing: 0.13em;
  text-transform: uppercase;
  color: var(--g-grey);
}

.support-plan .support-price {
  display: flex;
  align-items: baseline;
  gap: 8px;
  margin-top: 10px;
}

.support-price strong {
  font-size: 48px;
  line-height: 48px;
  font-weight: 600;
  letter-spacing: -0.03em;
  color: var(--g-ink);
}

.support-per {
  font-size: 15px;
  color: var(--g-grey);
}

.support-plan .support-annual {
  margin-top: 8px;
  font-size: 13px;
  line-height: 20px;
  color: var(--g-grey);
}

.support-cta {
  display: inline-flex;
  align-items: center;
  height: 42px;
  margin-top: 20px;
  padding: 0 20px;
  border: 1px solid var(--g-cyan-text);
  font-size: 15px;
  font-weight: 600;
  color: var(--g-cyan-text);
  text-decoration: none;
  transition: background-color 0.18s ease;
}

.support-cta:hover {
  background: var(--g-cyan-tint);
}

.support-plan .support-hours {
  margin-top: 36px;
}

.support-hours-head {
  display: flex;
  align-items: baseline;
  justify-content: space-between;
  gap: 16px;
  font-family: var(--vp-font-family-mono);
  font-size: 12px;
  line-height: 18px;
  letter-spacing: 0.13em;
  text-transform: uppercase;
  color: var(--g-grey);
}

.support-track {
  position: relative;
  height: 12px;
  margin-top: 14px;
  border-bottom: 1px solid var(--g-line);
}

.support-block {
  position: absolute;
  top: 0;
  bottom: 0;
  background: var(--g-cyan);
}

.support-ticks {
  position: relative;
  height: 18px;
  margin-top: 6px;
}

.support-tick {
  position: absolute;
  top: 0;
  font-family: var(--vp-font-family-mono);
  font-size: 12px;
  line-height: 18px;
  color: var(--g-grey);
  white-space: nowrap;
}

.support-plan .support-coverage {
  margin-top: 10px;
  font-size: 13px;
  line-height: 20px;
  color: var(--g-grey);
}

.support-plan .support-rows {
  margin-top: 40px;
  border-bottom: 1px solid var(--g-line);
}

.support-row {
  display: grid;
  grid-template-columns: 180px minmax(0, 1fr);
  gap: 24px;
  padding: 16px 0;
  border-top: 1px solid var(--g-line);
}

.support-row dt {
  font-family: var(--vp-font-family-mono);
  font-size: 12px;
  line-height: 26px;
  font-weight: 400;
  letter-spacing: 0.13em;
  text-transform: uppercase;
  color: var(--g-grey);
}

.support-row dd {
  font-size: 16px;
  line-height: 26px;
  color: var(--g-ink);
}

@media (max-width: 640px) {
  .support-row {
    grid-template-columns: minmax(0, 1fr);
    gap: 6px;
  }

  .support-row dt {
    line-height: 18px;
  }

  .support-hours-head {
    flex-direction: column;
    gap: 2px;
  }
}
</style>
