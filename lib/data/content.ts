import type { BlogPost, Category, Order, Review } from '@/lib/types'

export const categories: Category[] = [
  { id: 'whole-spices', name: 'Whole Spices', nameMl: 'മുഴു സുഗന്ധവ്യഞ്ജനങ്ങൾ', description: 'Pepper, cardamom, cloves, cinnamon', image: '/images/products/kurumulaku.png' },
  { id: 'chilli-powders', name: 'Chilli Powders', nameMl: 'മുളകുപൊടികൾ', description: 'Colour and heat', image: '/images/products/chilli-powder.png' },
  { id: 'spice-powders', name: 'Turmeric & Spice Powders', nameMl: 'മഞ്ഞളും പൊടികളും', description: 'Everyday essentials', image: '/images/products/turmeric.png' },
  { id: 'curry-masalas', name: 'Curry Masalas', nameMl: 'കറി മസാലകൾ', description: 'Kerala-style curry blends', image: '/images/products/chicken-masala.png' },
  { id: 'blended-seasonings', name: 'Blended Seasonings', nameMl: 'മിശ്രിത മസാലകൾ', description: 'Garam masala and more', image: '/images/products/garam-masala.png' },
  { id: 'kerala-specialities', name: 'Kerala Specialities', nameMl: 'കേരള സ്പെഷ്യൽ', description: 'Chukku, kudampuli, valan puli', image: '/images/products/kudam-puli.png' },
  { id: 'seeds-herbs', name: 'Seeds & Herbs', nameMl: 'വിത്തുകളും ഇലകളും', description: 'Cumin, fennel, mustard', image: '/images/products/fennel.png' },
]

export const getCategory = (id: string) => categories.find((c) => c.id === id)

const names = ['Anjali M.', 'Rahul Nair', 'Fathima K.', 'Joseph T.', 'Priya S.', 'Arjun Menon', 'Lekha R.', 'Deepak V.']
const bodies = [
  ['Aroma is outstanding', 'Opened the pouch and the whole kitchen smelled wonderful. Fresh and strong — will reorder.'],
  ['Just like home', 'Tastes like the spices my grandmother bought from the local market in Kochi.'],
  ['Good quality, quick delivery', 'Well packed, arrived in three days. The zip lock keeps it fresh.'],
  ['Great for fish curry', 'Used it in meen curry with kudampuli — authentic flavour. Highly recommend.'],
  ['Decent, slightly pricey', 'Quality is clearly good. Wish the larger packs had a bit more discount.'],
  ['My go-to now', 'Switched from a supermarket brand. The difference in fragrance is obvious.'],
]

export function reviewsFor(productId: string): Review[] {
  const seed = productId.length
  return bodies.map(([title, body], i) => ({
    id: `${productId}-r${i}`,
    productId,
    author: names[(i + seed) % names.length],
    rating: i === 4 ? 3 : i % 3 === 2 ? 4 : 5,
    title,
    body,
    date: `2026-${String(11 - i).padStart(2, '0')}-${String(10 + i).padStart(2, '0')}`,
    verifiedPurchase: false,
    helpful: 24 - i * 3,
    photos: i === 0 ? ['/images/hero.png'] : undefined,
  }))
}

export const homepageReviews = [
  { author: 'Meera Pillai', city: 'Bengaluru', rating: 5, text: 'The kudampuli and fish masala together made the best meen curry I have cooked outside Kerala.' },
  { author: 'Sanjay Kumar', city: 'Delhi', rating: 5, text: 'Cardamom pods are plump and fragrant. My chai has never smelled this good.' },
  { author: 'Ayesha Rahman', city: 'Kozhikode', rating: 4, text: 'Lovely packaging and quick delivery. Chukku is perfect for karkidakam kanji.' },
]

export const questions = [
  { q: 'Is this product free from added colour?', a: 'Product specifications will be confirmed by DLK Spices India. Please check the ingredients listed on the pack.' },
  { q: 'How long does it stay fresh after opening?', a: 'Stored airtight in a cool, dry place, whole spices keep their aroma for many months; powders are best used within 3–6 months.' },
  { q: 'Do you deliver outside Kerala?', a: 'Delivery coverage will be confirmed at checkout once shipping partners are connected.' },
]

export const orders: Order[] = [
  {
    id: 'DLK-10482',
    date: '2026-12-02',
    status: 'Shipped',
    customer: 'Anjali Menon',
    email: 'anjali@example.com',
    city: 'Kochi',
    items: [
      { productId: 'p-kurumulaku', weight: '250g', quantity: 1, price: 329 },
      { productId: 'p-kudam-puli', weight: '250g', quantity: 2, price: 279 },
    ],
    total: 887,
    payment: 'UPI',
    timeline: [
      { status: 'Pending', date: '2026-12-02 10:12' },
      { status: 'Confirmed', date: '2026-12-02 10:15' },
      { status: 'Processing', date: '2026-12-03 09:00' },
      { status: 'Shipped', date: '2026-12-04 17:40' },
    ],
  },
  {
    id: 'DLK-10411',
    date: '2026-11-18',
    status: 'Delivered',
    customer: 'Anjali Menon',
    email: 'anjali@example.com',
    city: 'Kochi',
    items: [
      { productId: 'p-elam', weight: '100g', quantity: 1, price: 429 },
      { productId: 'p-chicken-masala', weight: '200g', quantity: 1, price: 135 },
    ],
    total: 564,
    payment: 'Card',
    timeline: [
      { status: 'Pending', date: '2026-11-18 08:00' },
      { status: 'Confirmed', date: '2026-11-18 08:02' },
      { status: 'Processing', date: '2026-11-18 14:00' },
      { status: 'Shipped', date: '2026-11-19 11:30' },
      { status: 'Out for Delivery', date: '2026-11-21 08:10' },
      { status: 'Delivered', date: '2026-11-21 13:25' },
    ],
  },
  {
    id: 'DLK-10377',
    date: '2026-10-30',
    status: 'Cancelled',
    customer: 'Anjali Menon',
    email: 'anjali@example.com',
    city: 'Kochi',
    items: [{ productId: 'p-turmeric', weight: '500g', quantity: 1, price: 219 }],
    total: 279,
    payment: 'Cash on Delivery',
    timeline: [
      { status: 'Pending', date: '2026-10-30 19:00' },
      { status: 'Cancelled', date: '2026-10-30 21:10' },
    ],
  },
  {
    id: 'DLK-10490',
    date: '2026-12-05',
    status: 'Processing',
    customer: 'Rahul Nair',
    email: 'rahul@example.com',
    city: 'Thrissur',
    items: [{ productId: 'p-chukku', weight: '250g', quantity: 2, price: 239 }],
    total: 478,
    payment: 'UPI',
    timeline: [
      { status: 'Pending', date: '2026-12-05 12:00' },
      { status: 'Confirmed', date: '2026-12-05 12:01' },
      { status: 'Processing', date: '2026-12-05 15:00' },
    ],
  },
  {
    id: 'DLK-10493',
    date: '2026-12-06',
    status: 'Pending',
    customer: 'Fathima K.',
    email: 'fathima@example.com',
    city: 'Kozhikode',
    items: [{ productId: 'p-valan-puli', weight: '1kg', quantity: 1, price: 319 }],
    total: 379,
    payment: 'Net Banking',
    timeline: [{ status: 'Pending', date: '2026-12-06 09:40' }],
  },
  {
    id: 'DLK-10399',
    date: '2026-11-08',
    status: 'Refunded',
    customer: 'Joseph T.',
    email: 'joseph@example.com',
    city: 'Kottayam',
    items: [{ productId: 'p-garam-masala', weight: '250g', quantity: 1, price: 219 }],
    total: 279,
    payment: 'Wallet',
    timeline: [
      { status: 'Delivered', date: '2026-11-11 12:00' },
      { status: 'Returned', date: '2026-11-14 10:00' },
      { status: 'Refunded', date: '2026-11-16 16:00' },
    ],
  },
]

export const blogPosts: BlogPost[] = [
  {
    slug: 'kudampuli-vs-valan-puli',
    title: 'Kudampuli vs Valan Puli: Kerala’s Two Tamarinds',
    excerpt: 'Why Kerala cooks reach for smoky kudampuli in fish curry and fruity valan puli in sambar.',
    image: '/images/products/kudam-puli.png',
    date: '2026-11-28',
    readTime: '5 min',
    category: 'Spice Knowledge',
    body: [
      'Kerala kitchens keep two very different souring agents. Kudampuli (Malabar tamarind, Garcinia gummi-gutta) is a dried, smoked fruit rind with a deep, smoky sourness that softens into fish curries.',
      'Valan puli (common tamarind) is a sticky, fruity pulp — sweet-sour and bright. It is the backbone of sambar, rasam and puli inji.',
      'As a rule of thumb: reach for kudampuli in coastal fish and seafood curries, and valan puli for lentil and vegetable dishes.',
    ],
  },
  {
    slug: 'the-story-of-kurumulaku',
    title: 'The Story of Kurumulaku, the Black Gold of Malabar',
    excerpt: 'How black pepper shaped centuries of trade along the Kerala coast.',
    image: '/images/heritage-market.png',
    date: '2026-11-12',
    readTime: '7 min',
    category: 'Heritage',
    body: [
      'For centuries, the Malabar coast was the world’s pepper garden. Traders from distant lands arrived at Kerala ports seeking kurumulaku.',
      'Today, pepper vines still climb trees across the Western Ghats, and the spice remains at the heart of Kerala cooking — from pepper chicken to rasam.',
    ],
  },
  {
    slug: 'chukku-kaapi-recipe',
    title: 'Chukku Kaapi: A Warming Kerala Ritual',
    excerpt: 'A simple dry ginger coffee for rainy evenings.',
    image: '/images/products/chukku.png',
    date: '2026-10-30',
    readTime: '3 min',
    category: 'Recipes',
    body: [
      'Boil two cups of water with a teaspoon of crushed chukku, a few peppercorns, a pod of elam and a little jaggery.',
      'Add a spoon of coffee powder, simmer for a minute, strain and serve hot. A classic Kerala comfort during the monsoon.',
    ],
  },
  {
    slug: 'building-a-kerala-spice-box',
    title: 'Building a Kerala Spice Box',
    excerpt: 'The essential whole spices, powders and souring agents every Kerala kitchen keeps.',
    image: '/images/hero.png',
    date: '2026-10-10',
    readTime: '6 min',
    category: 'Spice Knowledge',
    body: [
      'Start with mustard seeds, fenugreek, turmeric, chilli and coriander — the daily essentials.',
      'Add kurumulaku, elam, cloves and cinnamon for biriyani and roasts, and keep kudampuli and valan puli for sour curries.',
    ],
  },
]

export const faqs = [
  { q: 'How do I place an order?', a: 'Browse the shop, choose a weight, add items to your cart and proceed to checkout. You can check out as a guest or with an account.' },
  { q: 'Which payment methods will be accepted?', a: 'The checkout supports UPI, credit/debit cards, net banking and wallets. Cash on Delivery may be available for selected PIN codes. Payments go live once our payment gateway is connected.' },
  { q: 'How long does delivery take?', a: 'Estimated delivery is typically 3–7 business days depending on your location. Exact timelines will be shown at checkout once shipping partners are connected.' },
  { q: 'How should I store my spices?', a: 'Keep spices in an airtight container in a cool, dry place away from sunlight and moisture. Whole spices retain aroma longer than powders.' },
  { q: 'What do the Malayalam names mean?', a: 'We show both English and Malayalam names so you can easily find familiar spices — for example Kurumulaku (കുരുമുളക്) is black pepper and Elam (ഏലം) is cardamom.' },
  { q: 'Can I return a product?', a: 'Please see our Return and Refund Policy for eligibility. Food products usually can be returned only if damaged or incorrect.' },
]
