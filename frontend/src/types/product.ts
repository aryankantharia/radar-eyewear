export type FrameShape =
'round' |
'square' |
'rectangle' |
'cat-eye' |
'aviator' |
'oval' |
'geometric' |
'rimless';

export type FrameMaterial = 'acetate' | 'metal' | 'titanium' | 'mixed';

export type Gender = 'unisex' | 'women' | 'men';

/** Which undertone this colourway harmonises best with. */
export type ColorTone = 'warm' | 'cool' | 'neutral';

export interface LensOption {
  id: string;
  name: string;
  description: string;
  priceModifier: number;
}

export interface ProductVariant {
  stock?: number;
  id: string;
  colorName: string;
  colorHex: string;
  colorTone: ColorTone;
}

export interface Product {
  id: string;
  name: string;
  brand: string;
  shape: FrameShape;
  material: FrameMaterial;
  gender: Gender;
  price: number;
  frameWidthMm: number;
  description: string;
  image: string;
  variants: ProductVariant[];
  lensOptions: LensOption[];
  rating: number;
  reviewCount: number;
  tags: string[];
  isTrending?: boolean;
  isFeatured?: boolean;
}
