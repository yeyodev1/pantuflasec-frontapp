<script setup lang="ts">
import { computed, reactive, ref } from 'vue'
import AdminShell from '@/layout/AdminShell.vue'
import SkeletonBox from '@/components/ui/SkeletonBox.vue'
import { categories } from '@/config/catalog'
import { settingService } from '@/services/setting.service'
import { useToastStore } from '@/stores/toast'
import { formatMoney } from '@/utils/format'
import type { ApiError, Category } from '@/types'

/**
 * Descuento por categoría (Black Friday). El back lo aplica al mostrar y al
 * cobrar; los precios guardados no cambian, así que apagarlo es poner 0.
 * Se editan como texto para que un campo vacío signifique "sin descuento".
 */
const toast = useToastStore()
const values = reactive<Record<string, string>>({})
const loading = ref(true)
const saving = ref(false)

const percent = (key: Category) => Number(values[key]) || 0
const active = computed(() => categories.filter((c) => percent(c.key) > 0))

settingService
  .discounts()
  .then((d) => categories.forEach((c) => (values[c.key] = d[c.key] ? String(d[c.key]) : '')))
  .catch((e: ApiError) => toast.error(e.message))
  .finally(() => (loading.value = false))

async function save() {
  saving.value = true
  try {
    const payload = Object.fromEntries(categories.map((c) => [c.key, percent(c.key)]))
    const saved = await settingService.updateDiscounts(payload)
    categories.forEach((c) => (values[c.key] = saved[c.key] ? String(saved[c.key]) : ''))
    toast.success(active.value.length ? 'Descuentos activos en la tienda' : 'Descuentos apagados: la tienda volvió a precio normal')
  } catch (e) {
    toast.error((e as ApiError).message)
  } finally {
    saving.value = false
  }
}

function clearAll() {
  categories.forEach((c) => (values[c.key] = ''))
  save()
}
</script>

<template>
  <AdminShell title="Descuentos por categoría">
    <div class="intro">
      <p><strong>Cómo funciona:</strong> escribe el porcentaje de descuento de cada categoría y toca <strong>Guardar</strong>.</p>
      <ul>
        <li>Se aplica al instante a <strong>todos</strong> los productos de esa categoría: en la tienda, en el carrito y en el cobro.</li>
        <li>La tienda muestra el precio nuevo, el anterior tachado y una etiqueta roja con el %.</li>
        <li>Vacío o 0 = sin descuento. Tus precios guardados <strong>no cambian</strong>.</li>
        <li>Cuando termine la promo, toca <strong>Quitar todos los descuentos</strong> y todo vuelve a precio normal.</li>
      </ul>
    </div>

    <p class="status" :class="{ 'status--on': active.length }" aria-live="polite">
      <i :class="active.length ? 'fa-solid fa-tags' : 'fa-regular fa-circle'"></i>
      <template v-if="active.length">
        Activos ahora:
        {{ active.map((c) => `${c.label} ${percent(c.key)}%`).join(' · ') }}
      </template>
      <template v-else>Ningún descuento activo: la tienda está a precio normal.</template>
    </p>

    <form v-if="!loading" class="form" @submit.prevent="save">
      <div v-for="c in categories" :key="c.key" class="row" :class="{ 'row--on': percent(c.key) > 0 }">
        <label :for="`d-${c.key}`" class="row__label"><i :class="c.icon"></i> {{ c.label }}</label>
        <div class="row__input">
          <input
            :id="`d-${c.key}`"
            v-model.trim="values[c.key]"
            :name="c.key"
            type="text"
            inputmode="numeric"
            pattern="[0-9]{0,2}"
            maxlength="2"
            placeholder="0"
            :aria-describedby="`d-${c.key}-ex`"
          />
          <span aria-hidden="true">%</span>
        </div>
        <span :id="`d-${c.key}-ex`" class="row__example">
          <template v-if="percent(c.key) > 0">Ej.: {{ formatMoney(20) }} → {{ formatMoney((20 * (100 - percent(c.key))) / 100) }}</template>
          <template v-else>Sin descuento</template>
        </span>
      </div>

      <div class="form__actions">
        <button type="submit" class="btn btn--primary" :disabled="saving">
          <i :class="saving ? 'fa-solid fa-spinner fa-spin' : 'fa-solid fa-floppy-disk'"></i> Guardar descuentos
        </button>
        <button type="button" class="btn btn--ghost" :disabled="saving || !active.length" @click="clearAll">
          <i class="fa-solid fa-xmark"></i> Quitar todos los descuentos
        </button>
      </div>
    </form>
    <div v-else class="form">
      <SkeletonBox v-for="n in 6" :key="n" style="height: 3.2rem" />
    </div>
  </AdminShell>
</template>

<style scoped lang="scss">
.intro {
  @include card;
  padding: 0.9rem 1rem;
  font-size: $text-sm;
  color: $ink;
  max-width: 640px;
  margin-bottom: 1rem;

  ul {
    margin: 0.5rem 0 0;
    padding-left: 1.1rem;
    @include flex(column, stretch, flex-start, 0.3rem);
  }
}

.status {
  font-size: $text-sm;
  color: $ink-muted;
  @include flex(row, center, flex-start, 0.5rem);
  margin-bottom: 1rem;

  &--on {
    color: $danger;
    font-weight: 600;
  }
}

.form {
  @include flex(column, stretch, flex-start, 0.5rem);
  max-width: 640px;

  &__actions {
    @include flex(row, center, flex-start, 0.5rem);
    flex-wrap: wrap;
    margin-top: 0.5rem;
  }
}

.row {
  @include card;
  padding: 0.6rem 1rem;
  @include flex(row, center, flex-start, 0.75rem);
  flex-wrap: wrap;
  @include transition(border-color);

  &--on {
    border-color: $danger;
  }

  &__label {
    flex: 1 1 8rem;
    margin: 0;
    font-weight: 600;
    color: $ink;
    @include flex(row, center, flex-start, 0.5rem);
  }

  &__input {
    @include flex(row, center, flex-start, 0.35rem);
    font-weight: 600;

    input {
      width: 4.5rem;
      text-align: right;
    }
  }

  &__example {
    flex: 1 1 100%;
    font-size: $text-xs;
    color: $ink-muted;

    @include from('sm') {
      flex: 0 0 9rem;
      text-align: right;
    }
  }
}
</style>
