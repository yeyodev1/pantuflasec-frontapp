<script setup lang="ts">
import { computed, reactive, ref } from 'vue'
import AdminShell from '@/layout/AdminShell.vue'
import SkeletonBox from '@/components/ui/SkeletonBox.vue'
import { categories } from '@/config/catalog'
import { settingService } from '@/services/setting.service'
import { useToastStore } from '@/stores/toast'
import { formatMoney } from '@/utils/format'
import type { ApiError, Category, CategoryDiscounts } from '@/types'

/**
 * Descuento por categoría (Black Friday). El back lo aplica al mostrar y al
 * cobrar; los precios guardados no cambian, así que apagarlo es poner 0.
 * Cada categoría puede partirse en rangos de precio (peluches de $10 a $125
 * no aguantan el mismo %). Se editan como texto: vacío = sin descuento.
 */
type Row = { from: string; percent: string }

const toast = useToastStore()
const rows = reactive(Object.fromEntries(categories.map((c) => [c.key, [] as Row[]])) as Record<Category, Row[]>)
const loading = ref(true)
const saving = ref(false)

const num = (s: string) => Number(String(s).replace(',', '.')) || 0
// Un solo rango vale para todos los precios: su "desde" se oculta y es 0.
const tiersOf = (key: Category) => {
  const list = rows[key]
  return list
    .filter((r) => r.percent !== '')
    .map((r) => ({ from: list.length > 1 ? num(r.from) : 0, percent: num(r.percent) }))
    .sort((a, b) => a.from - b.from)
}
const isOn = (key: Category) => tiersOf(key).some((t) => t.percent > 0)
const active = computed(() => categories.filter((c) => isOn(c.key)))

function describe(key: Category): string {
  const tiers = tiersOf(key)
  if (!tiers.some((t) => t.percent > 0)) return 'Sin descuento'
  const [first] = tiers
  if (tiers.length === 1 && first?.from === 0) return `${first.percent}% a todo`
  return tiers
    .map((t, i) => {
      const next = tiers[i + 1]
      const range = next ? `${formatMoney(t.from)} a ${formatMoney(next.from - 0.01)}` : `${formatMoney(t.from)} o más`
      return `${range}: ${t.percent ? `${t.percent}%` : 'sin descuento'}`
    })
    .join(' · ')
}

function fill(saved: CategoryDiscounts) {
  categories.forEach((c) => {
    const tiers = [...(saved[c.key] ?? [])].sort((a, b) => a.from - b.from)
    rows[c.key] = tiers.length
      ? tiers.map((t) => ({ from: String(t.from), percent: String(t.percent) }))
      : [{ from: '0', percent: '' }]
  })
}

const addRow = (key: Category) => rows[key].push({ from: '', percent: '' })
const removeRow = (key: Category, i: number) => rows[key].splice(i, 1)

settingService
  .discounts()
  .then(fill)
  .catch((e: ApiError) => toast.error(e.message))
  .finally(() => (loading.value = false))

async function save() {
  saving.value = true
  try {
    const payload = Object.fromEntries(categories.map((c) => [c.key, tiersOf(c.key)]))
    fill(await settingService.updateDiscounts(payload))
    toast.success(active.value.length ? 'Descuentos activos en la tienda' : 'Descuentos apagados: la tienda volvió a precio normal')
  } catch (e) {
    toast.error((e as ApiError).message)
  } finally {
    saving.value = false
  }
}

function clearAll() {
  fill({})
  save()
}
</script>

<template>
  <AdminShell title="Descuentos por categoría">
    <div class="intro">
      <p><strong>Cómo funciona:</strong> escribe el porcentaje de descuento de cada categoría y toca <strong>Guardar</strong>.</p>
      <ul>
        <li>Se aplica al instante a <strong>todos</strong> los productos de esa categoría: en la tienda, en el carrito y en el cobro.</li>
        <li>
          ¿Precios muy distintos en una categoría? Toca <strong>Agregar rango de precio</strong>: cada rango va desde su precio
          hasta el siguiente (ej.: desde $5 → 25%, desde $20 → 15%, desde $50 → 10%).
        </li>
        <li>La tienda muestra el precio nuevo, el anterior tachado y una etiqueta roja con el %.</li>
        <li>Vacío o 0 = sin descuento. Tus precios guardados <strong>no cambian</strong>.</li>
        <li>Cuando termine la promo, toca <strong>Quitar todos los descuentos</strong> y todo vuelve a precio normal.</li>
      </ul>
    </div>

    <p class="status" :class="{ 'status--on': active.length }" aria-live="polite">
      <i :class="active.length ? 'fa-solid fa-tags' : 'fa-regular fa-circle'"></i>
      <template v-if="active.length">
        Activos ahora:
        {{ active.map((c) => `${c.label} (${describe(c.key)})`).join(' · ') }}
      </template>
      <template v-else>Ningún descuento activo: la tienda está a precio normal.</template>
    </p>

    <form v-if="!loading" class="form" @submit.prevent="save">
      <fieldset v-for="c in categories" :key="c.key" class="row" :class="{ 'row--on': isOn(c.key) }">
        <legend class="row__label"><i :class="c.icon"></i> {{ c.label }}</legend>
        <div v-for="(r, i) in rows[c.key]" :key="i" class="tier">
          <template v-if="rows[c.key].length > 1">
            <label :for="`f-${c.key}-${i}`">Desde $</label>
            <input
              :id="`f-${c.key}-${i}`"
              v-model.trim="r.from"
              :name="`${c.key}-from-${i}`"
              type="text"
              inputmode="decimal"
              pattern="[0-9]+([.,][0-9]{1,2})?"
              placeholder="0"
              class="tier__from"
            />
          </template>
          <label :for="`d-${c.key}-${i}`" class="visually-hidden">Descuento de {{ c.label }}</label>
          <input
            :id="`d-${c.key}-${i}`"
            v-model.trim="r.percent"
            :name="`${c.key}-percent-${i}`"
            type="text"
            inputmode="numeric"
            pattern="[0-9]{0,2}"
            maxlength="2"
            placeholder="0"
            :aria-describedby="`d-${c.key}-ex`"
          />
          <span aria-hidden="true">%</span>
          <button
            v-if="rows[c.key].length > 1"
            type="button"
            class="tier__remove"
            :aria-label="`Quitar rango ${i + 1} de ${c.label}`"
            @click="removeRow(c.key, i)"
          >
            <i class="fa-solid fa-trash-can"></i>
          </button>
        </div>
        <button type="button" class="row__add" @click="addRow(c.key)">
          <i class="fa-solid fa-plus"></i> Agregar rango de precio
        </button>
        <span :id="`d-${c.key}-ex`" class="row__example">{{ describe(c.key) }}</span>
      </fieldset>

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
  margin: 0;
  min-width: 0;
  padding: 0.6rem 1rem 0.75rem;
  @include flex(column, flex-start, flex-start, 0.4rem);
  @include transition(border-color);

  &--on {
    border-color: $danger;
  }

  &__label {
    padding: 0;
    font-weight: 600;
    color: $ink;
    @include flex(row, center, flex-start, 0.5rem);
  }

  &__add {
    background: none;
    border: 0;
    padding: 0.35rem 0;
    font: inherit;
    font-size: $text-xs;
    color: $ink-muted;
    text-decoration: underline;
    cursor: pointer;
  }

  &__example {
    font-size: $text-xs;
    color: $ink-muted;
  }
}

.tier {
  @include flex(row, center, flex-start, 0.35rem);
  font-weight: 600;

  label {
    margin: 0;
    font-weight: 500;
    font-size: $text-sm;
    white-space: nowrap;
  }

  input {
    flex: 0 1 4.5rem;
    min-width: 0;
    width: 4.5rem;
    text-align: right;
  }

  &__remove {
    background: none;
    border: 0;
    min-width: 2.5rem;
    min-height: 2.5rem;
    color: $ink-muted;
    cursor: pointer;
  }
}
</style>
