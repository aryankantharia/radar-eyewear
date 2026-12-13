export interface CartLine {
  id: string; // unique line id
  productId: string;
  productName: string;
  brand: string;
  image: string;
  shape: string;
  price: number;
  variantId: string;
  variantColorName: string;
  variantColorHex: string;
  lensOptionId: string;
  lensOptionName: string;
  lensPriceModifier: number;
  quantity: number;
}