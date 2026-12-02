<script setup lang="ts">
import { computed } from 'vue'
import { useI18n } from '../i18n'
import { SUPPORT } from './config'
import { SUPPORT_PLAN, supportDiscountLabel } from '../../support'

const { tr, link, formatPrice } = useI18n()

const annualNote = computed(
  () =>
    `${tr('Billed annually')} ${formatPrice(SUPPORT_PLAN.price.annual)} · ${supportDiscountLabel(SUPPORT_PLAN.price, tr)}`
)
</script>

<template>
<section class="home-sec">
  <div class="g-wrap">
    <header class="g-sec-head">
      <h2 class="g-h2">{{ tr(SUPPORT.title) }}</h2>
      <p class="g-lead">{{ tr(SUPPORT.lead) }}</p>
    </header>

    <div class="home-support-strip">
      <div class="home-support-cell">
        <p class="home-support-value">
          <strong>{{ formatPrice(SUPPORT_PLAN.price.monthly) }}</strong>
          <span class="g-label muted">{{ tr('per month') }}</span>
        </p>
        <p class="home-support-note">{{ annualNote }}</p>
      </div>
      <div class="home-support-cell">
        <p class="home-support-value">{{ tr('8 hours a day') }}</p>
        <p class="home-support-note">
          {{ tr('Beijing time') }} 10:00–16:00 / 21:00–23:00
        </p>
      </div>
      <div class="home-support-cell">
        <p class="home-support-value">{{ tr('2 per year') }}</p>
        <p class="home-support-note">{{ tr('1 hour each') }}</p>
      </div>
      <div class="home-support-cell">
        <p class="home-support-value">{{ tr('2 business hours') }}</p>
        <p class="home-support-note">{{ tr('main window') }}</p>
      </div>
    </div>

    <div class="g-actions">
      <a class="g-button" :href="link(SUPPORT.cta.link)">
        {{ tr(SUPPORT.cta.text) }}
        <svg class="g-arrow" viewBox="0 0 20 20" width="20" height="20" aria-hidden="true">
          <path d="M3 10h13M11 5l5 5-5 5" />
        </svg>
      </a>
    </div>
  </div>
</section>
</template>

<style>
.home-support-strip {
  display: grid;
  grid-template-columns: repeat(4, minmax(0, 1fr));
  margin-top: 56px;
  border-top: 1px solid var(--g-line);
  border-left: 1px solid var(--g-line);
}

.home-support-cell {
  display: flex;
  flex-direction: column;
  gap: 8px;
  min-width: 0;
  padding: 28px 24px;
  border-right: 1px solid var(--g-line);
  border-bottom: 1px solid var(--g-line);
}

.home-support-value {
  display: flex;
  align-items: baseline;
  gap: 6px;
  font-size: 16px;
  line-height: 24px;
  font-weight: 500;
  color: var(--g-ink);
}

.home-support-value strong {
  font-size: 30px;
  line-height: 1.1;
  font-weight: 600;
  letter-spacing: -0.02em;
}

.home-support-note {
  font-size: 13px;
  line-height: 20px;
  color: var(--g-grey);
}

@media (max-width: 900px) {
  .home-support-strip {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
}

@media (max-width: 640px) {
  .home-support-strip {
    grid-template-columns: minmax(0, 1fr);
  }

  .home-support-cell {
    padding: 22px 20px;
  }
}
</style>
