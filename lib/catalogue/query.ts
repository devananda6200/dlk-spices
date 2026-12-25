export const CATEGORY_COLUMNS = 'id,slug,name_en,name_ml,description,image_url'
export const PRODUCT_COLUMNS = `id,slug,category_id,name_en,name_ml,description_en,description_ml,
  short_description_en,short_description_ml,spice_type,images,search_terms,tags,
  ingredients,usage,storage,packaging,origin,is_active,created_at,updated_at,
  product_variants(id,weight_label,packaging_label,mrp_paise,selling_price_paise,is_active,inventory(quantity_on_hand))`
