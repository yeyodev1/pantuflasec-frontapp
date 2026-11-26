/** Espejo de CATEGORIES en el backapp (product.model.ts). */
export type Category =
  | 'pantuflas'
  | 'peluches'
  | 'tazas'
  | 'tomatodos'
  | 'pijamas'
  | 'mantas'
  | 'arreglos'
  | 'accesorios'
  | 'otros'

export interface ProductVariant {
  _id: string
  label: string
  size: string
  color: string
  sku: string
  /** null = usa el precio base del producto */
  price: number | null
  stock: number
  /** Solo con descuento de categoría: precio antes del descuento, para tacharlo. */
  listPrice?: number
}

export interface ProductImage {
  url: string
  publicId: string
}

export interface Product {
  _id: string
  name: string
  slug: string
  description: string
  category: Category
  collection: string
  price: number
  compareAtPrice: number | null
  /** Descuento de su categoría ya aplicado a `price` (Black Friday). */
  discountPercent?: number
  images: ProductImage[]
  variants: ProductVariant[]
  tags: string[]
  isActive: boolean
  featured: boolean
  /** Sección "Nuevo": lo marca el admin cuando llega mercadería. */
  newArrival: boolean
  /** Sale en el inicio agrupado por colección (check en el editor). */
  showOnHome: boolean
  sortOrder: number
  createdAt: string
  updatedAt: string
}

export interface ProductFacets {
  categories: Array<{ key: Category; count: number; cover: string | null }>
  collections: Array<{ name: string; count: number }>
}

export type ProductSort = 'featured' | 'recent' | 'price-asc' | 'price-desc' | 'name'

export interface ProductQuery {
  q?: string
  category?: Category | ''
  collection?: string
  featured?: boolean
  newArrival?: boolean
  showOnHome?: boolean
  sort?: ProductSort
  page?: number
  limit?: number
}

/** Tramo "desde $from → percent %"; un descuento plano es un tramo desde 0. */
export interface PriceTier {
  from: number
  percent: number
}

/** Descuentos por categoría que edita el admin en /admin/descuentos. */
export type CategoryDiscounts = Partial<Record<Category, PriceTier[]>>
