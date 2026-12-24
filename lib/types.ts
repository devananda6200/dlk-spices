export type CategoryId =
  | 'whole-spices'
  | 'chilli-powders'
  | 'spice-powders'
  | 'curry-masalas'
  | 'blended-seasonings'
  | 'kerala-specialities'
  | 'seeds-herbs'

export type Category = {
  id: CategoryId
  name: string
  nameMl: string
  description: string
  image: string
}

export type Variant = {
  weight: string
  /** Admin configured packaging for this individual weight. */
  packaging?: string
  /** Prices and availability are intentionally absent until configured by an admin. */
  mrp?: number
  price?: number
  stock?: number
}

export type ProductTag = 'bestseller' | 'new' | 'trending' | 'offer' | 'kerala'

export type Product = {
  id: string
  slug: string
  name: string
  nameMl: string
  /** Common Kerala name in English letters, e.g. "Kurumulaku" */
  localName?: string
  /** Additional English or Malayalam terms used by search, AI and recommendations. */
  searchTerms?: string[]
  category: CategoryId
  spiceType: string
  images: string[]
  shortDescription: string
  shortDescriptionMl?: string
  description: string
  descriptionMl?: string
  variants: Variant[]
  rating: number
  reviewCount: number
  soldCount: number
  tags: ProductTag[]
  createdAt: string
  ingredients?: string
  usage?: string[]
  storage?: string
  packaging?: string
  /** Only set once the origin is verified by DLK Spices India */
  origin?: string
  nutrition?: { label: string; value: string }[]
  enabled: boolean
}

export type Review = {
  id: string
  productId: string
  author: string
  rating: number
  title: string
  body: string
  date: string
  /** Must only be true when a backend purchase record exists */
  verifiedPurchase: boolean
  helpful: number
  photos?: string[]
}

export type OrderStatus =
  | 'Pending'
  | 'Confirmed'
  | 'Processing'
  | 'Shipped'
  | 'Out for Delivery'
  | 'Delivered'
  | 'Cancelled'
  | 'Returned'
  | 'Refunded'

export type Order = {
  id: string
  date: string
  status: OrderStatus
  customer: string
  email: string
  city: string
  items: { productId: string; weight: string; quantity: number; price: number }[]
  total: number
  payment: string
  timeline: { status: OrderStatus; date: string }[]
}

export type CartItem = {
  productId: string
  weight: string
  quantity: number
}

export type BlogPost = {
  slug: string
  title: string
  excerpt: string
  image: string
  date: string
  readTime: string
  category: string
  body: string[]
}
