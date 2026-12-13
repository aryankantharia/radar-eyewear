import type { FrameMaterial, LensOption, Product, ProductVariant } from '../types/product';
import { DEMO_USD_TO_INR } from '../utils/currency';

const IMG = {
  round: "/models/glasses/previews/round.png",
  square: "/models/glasses/previews/square.png",
  rectangle: "/models/glasses/previews/rectangle.png",
  catEye: "/models/glasses/previews/cat-eye.png",
  aviator: "/models/glasses/previews/aviator.png",
  geometric: "/models/glasses/previews/geometric.png",
  rimless: "/models/glasses/previews/rimless.png",
  oval: "/models/glasses/previews/oval.png"
};

export const LENS_OPTIONS: LensOption[] = [
{ id: 'standard', name: 'Standard clear', description: 'Anti-scratch coated clear lenses', priceModifier: 0 },
{ id: 'blue-light', name: 'Blue light filtering', description: 'Reduces digital eye strain', priceModifier: 25 * DEMO_USD_TO_INR },
{ id: 'photochromic', name: 'Photochromic', description: 'Darkens automatically in sunlight', priceModifier: 45 * DEMO_USD_TO_INR },
{ id: 'prescription', name: 'Prescription-ready', description: 'Single-vision, ground to your Rx', priceModifier: 60 * DEMO_USD_TO_INR }];


function variantsFor(shape: Product['shape'], material: FrameMaterial, prefix: string): ProductVariant[] {
  if (shape === 'square' || shape === 'rectangle') {
    return [
      { id: `${prefix}-black`, colorName: 'Jet Black', colorHex: '#1C1917', colorTone: 'cool' },
      { id: `${prefix}-tortoise`, colorName: 'Tortoise', colorHex: '#8A5A2B', colorTone: 'warm' },
      { id: `${prefix}-crystal`, colorName: 'Crystal Clear', colorHex: '#E6E1D6', colorTone: 'neutral' }
    ];
  }
  if (shape === 'round') {
    return [
      { id: `${prefix}-tortoise`, colorName: 'Tortoise', colorHex: '#8A5A2B', colorTone: 'warm' },
      { id: `${prefix}-black`, colorName: 'Jet Black', colorHex: '#1C1917', colorTone: 'cool' },
      { id: `${prefix}-crystal`, colorName: 'Crystal Clear', colorHex: '#E6E1D6', colorTone: 'neutral' }
    ];
  }
  if (shape === 'cat-eye') {
    return [
      { id: `${prefix}-rosegold`, colorName: 'Rose Gold', colorHex: '#C99C88', colorTone: 'neutral' },
      { id: `${prefix}-tortoise`, colorName: 'Tortoise', colorHex: '#8A5A2B', colorTone: 'warm' },
      { id: `${prefix}-black`, colorName: 'Jet Black', colorHex: '#1C1917', colorTone: 'cool' }
    ];
  }
  if (shape === 'aviator') {
    return [
      { id: `${prefix}-gold`, colorName: 'Polished Gold', colorHex: '#C9A24B', colorTone: 'warm' },
      { id: `${prefix}-silver`, colorName: 'Brushed Silver', colorHex: '#B9C0C6', colorTone: 'cool' },
      { id: `${prefix}-gunmetal`, colorName: 'Gunmetal', colorHex: '#4B4E52', colorTone: 'cool' }
    ];
  }
  if (shape === 'geometric') {
    return [
      { id: `${prefix}-olive`, colorName: 'Olive', colorHex: '#5C6B47', colorTone: 'warm' },
      { id: `${prefix}-black`, colorName: 'Jet Black', colorHex: '#1C1917', colorTone: 'cool' },
      { id: `${prefix}-tortoise`, colorName: 'Tortoise', colorHex: '#8A5A2B', colorTone: 'warm' }
    ];
  }
  if (shape === 'oval' || shape === 'rimless') {
    return [
      { id: `${prefix}-silver`, colorName: 'Brushed Silver', colorHex: '#B9C0C6', colorTone: 'cool' },
      { id: `${prefix}-gold`, colorName: 'Polished Gold', colorHex: '#C9A24B', colorTone: 'warm' },
      { id: `${prefix}-gunmetal`, colorName: 'Gunmetal', colorHex: '#4B4E52', colorTone: 'cool' }
    ];
  }

  if (material === 'metal' || material === 'titanium') {
    return [
      { id: `${prefix}-silver`, colorName: 'Brushed Silver', colorHex: '#B9C0C6', colorTone: 'cool' },
      { id: `${prefix}-gold`, colorName: 'Polished Gold', colorHex: '#C9A24B', colorTone: 'warm' },
      { id: `${prefix}-gunmetal`, colorName: 'Gunmetal', colorHex: '#4B4E52', colorTone: 'cool' }
    ];
  }
  return [
    { id: `${prefix}-black`, colorName: 'Jet Black', colorHex: '#1C1917', colorTone: 'cool' },
    { id: `${prefix}-tortoise`, colorName: 'Tortoise', colorHex: '#8A5A2B', colorTone: 'warm' },
    { id: `${prefix}-crystal`, colorName: 'Crystal Clear', colorHex: '#E6E1D6', colorTone: 'neutral' }
  ];
}

const base = (
id: string,
name: string,
brand: string,
shape: Product['shape'],
material: FrameMaterial,
gender: Product['gender'],
usdPrice: number,
frameWidthMm: number,
image: string,
rating: number,
reviewCount: number,
tags: string[],
flags?: {trending?: boolean;featured?: boolean;})
: Product => ({
  id,
  name,
  brand,
  shape,
  material,
  gender,
  price: usdPrice * DEMO_USD_TO_INR,
  frameWidthMm,
  description: `${name} is a ${material} ${shape.replace('-', ' ')} frame designed for everyday wear, balancing comfort with a distinct silhouette.`,
  image,
  variants: variantsFor(shape, material, id),
  lensOptions: LENS_OPTIONS,
  rating,
  reviewCount,
  tags,
  isTrending: flags?.trending,
  isFeatured: flags?.featured
});

export const PRODUCTS: Product[] = [
// Round
base('harper-round', 'Harper Round', 'Ridgeline', 'round', 'acetate', 'unisex', 148, 132, IMG.round, 4.7, 214, ['classic', 'everyday'], { featured: true }),
base('nell-round-petite', 'Nell Round Petite', 'Ridgeline', 'round', 'acetate', 'women', 128, 122, IMG.round, 4.5, 98, ['petite']),
base('foster-round-bold', 'Foster Round Bold', 'Cove & Co', 'round', 'mixed', 'men', 165, 140, IMG.round, 4.6, 121, ['bold']),
base('sable-round-wire', 'Sable Round Wire', 'Cove & Co', 'round', 'metal', 'unisex', 118, 130, IMG.round, 4.4, 76, ['lightweight'], { trending: true }),
// Square
base('nolan-square', 'Nolan Square', 'Ridgeline', 'square', 'acetate', 'unisex', 152, 138, IMG.square, 4.8, 302, ['bold', 'statement'], { trending: true }),
base('vale-square-petite', 'Vale Square Petite', 'Ridgeline', 'square', 'acetate', 'women', 132, 124, IMG.square, 4.5, 87, ['petite']),
base('rook-bold-square', 'Rook Bold Square', 'Cove & Co', 'square', 'mixed', 'men', 172, 144, IMG.square, 4.6, 143, ['bold']),
base('dax-square-steel', 'Dax Square Steel', 'Cove & Co', 'square', 'metal', 'men', 138, 136, IMG.square, 4.3, 64, ['minimal']),
// Rectangle
base('sutton-rectangle', 'Sutton Rectangle', 'Ridgeline', 'rectangle', 'acetate', 'unisex', 145, 136, IMG.rectangle, 4.6, 189, ['office', 'classic'], { featured: true }),
base('marlow-rectangle-slim', 'Marlow Rectangle Slim', 'Ridgeline', 'rectangle', 'titanium', 'unisex', 188, 128, IMG.rectangle, 4.7, 132, ['lightweight']),
base('costa-rectangle-bold', 'Costa Rectangle Bold', 'Cove & Co', 'rectangle', 'acetate', 'men', 158, 142, IMG.rectangle, 4.4, 58, ['bold']),
base('wren-rectangle-petite', 'Wren Rectangle Petite', 'Ridgeline', 'rectangle', 'acetate', 'women', 128, 120, IMG.rectangle, 4.5, 91, ['petite']),
// Cat-eye
base('ivy-cat-eye', 'Ivy Cat-Eye', 'Ridgeline', 'cat-eye', 'acetate', 'women', 148, 126, IMG.catEye, 4.8, 256, ['feminine', 'statement'], { featured: true }),
base('reeve-cat-eye-sharp', 'Reeve Cat-Eye Sharp', 'Cove & Co', 'cat-eye', 'acetate', 'women', 162, 130, IMG.catEye, 4.6, 112, ['bold']),
base('briar-cat-eye-petite', 'Briar Cat-Eye Petite', 'Ridgeline', 'cat-eye', 'acetate', 'women', 134, 118, IMG.catEye, 4.5, 74, ['petite']),
base('lark-cat-eye-oversized', 'Lark Cat-Eye Oversized', 'Cove & Co', 'cat-eye', 'mixed', 'women', 178, 138, IMG.catEye, 4.7, 168, ['oversized'], { trending: true }),
// Aviator
base('quinn-aviator', 'Quinn Aviator', 'Ridgeline', 'aviator', 'metal', 'unisex', 158, 138, IMG.aviator, 4.7, 241, ['classic'], { trending: true }),
base('dune-aviator-classic', 'Dune Aviator Classic', 'Cove & Co', 'aviator', 'metal', 'men', 168, 144, IMG.aviator, 4.6, 176, ['classic']),
base('mira-aviator-petite', 'Mira Aviator Petite', 'Ridgeline', 'aviator', 'metal', 'women', 142, 126, IMG.aviator, 4.4, 69, ['petite']),
base('arlo-aviator-titanium', 'Arlo Aviator Titanium', 'Cove & Co', 'aviator', 'titanium', 'unisex', 198, 136, IMG.aviator, 4.8, 133, ['lightweight'], { featured: true }),
// Oval
base('elm-oval', 'Elm Oval', 'Ridgeline', 'oval', 'acetate', 'unisex', 138, 128, IMG.oval, 4.5, 104, ['everyday']),
base('sage-oval-soft', 'Sage Oval Soft', 'Ridgeline', 'oval', 'acetate', 'women', 128, 122, IMG.oval, 4.4, 62, ['soft']),
base('teo-oval-bold', 'Teo Oval Bold', 'Cove & Co', 'oval', 'mixed', 'men', 155, 140, IMG.oval, 4.5, 88, ['bold']),
base('cass-oval-titanium', 'Cass Oval Titanium', 'Cove & Co', 'oval', 'titanium', 'unisex', 178, 132, IMG.oval, 4.7, 119, ['lightweight']),
// Geometric
base('fenn-geometric', 'Fenn Geometric', 'Ridgeline', 'geometric', 'acetate', 'unisex', 158, 136, IMG.geometric, 4.6, 143, ['modern'], { trending: true }),
base('pace-hex-bold', 'Pace Hex Bold', 'Cove & Co', 'geometric', 'acetate', 'men', 168, 142, IMG.geometric, 4.5, 77, ['bold']),
base('wynn-geometric-petite', 'Wynn Geometric Petite', 'Ridgeline', 'geometric', 'acetate', 'women', 138, 122, IMG.geometric, 4.4, 53, ['petite']),
base('ridge-geometric-titanium', 'Ridge Geometric Titanium', 'Cove & Co', 'geometric', 'titanium', 'unisex', 188, 134, IMG.geometric, 4.7, 96, ['modern']),
// Rimless
base('finch-rimless', 'Finch Rimless', 'Ridgeline', 'rimless', 'titanium', 'unisex', 168, 132, IMG.rimless, 4.6, 121, ['minimal'], { featured: true }),
base('loro-rimless-light', 'Loró Rimless Light', 'Cove & Co', 'rimless', 'titanium', 'women', 178, 124, IMG.rimless, 4.5, 84, ['lightweight']),
base('bay-rimless-classic', 'Bay Rimless Classic', 'Ridgeline', 'rimless', 'titanium', 'men', 172, 140, IMG.rimless, 4.4, 67, ['minimal']),
base('marin-rimless-slim', 'Marin Rimless Slim', 'Cove & Co', 'rimless', 'titanium', 'unisex', 188, 128, IMG.rimless, 4.6, 102, ['lightweight'], { trending: true }),
// New Iconic & Curated Dummy Products
base('artisan-wayfarer', 'Artisan Wayfarer Acetate', 'Oliver & York', 'square', 'acetate', 'unisex', 172, 142, IMG.square, 4.8, 192, ['artisan', 'wayfarer', 'handcrafted'], { trending: true }),
base('kensington-keyhole-p3', 'Kensington P3 Keyhole', 'Whitehall & Co', 'round', 'acetate', 'unisex', 165, 134, IMG.round, 4.9, 245, ['classic', 'keyhole', 'heritage'], { trending: true }),
base('vanguard-titanium-aviator', 'Vanguard Beta-Titanium Aviator', 'AeroCraft Precision', 'aviator', 'titanium', 'unisex', 233, 144, IMG.aviator, 4.8, 168, ['titanium', 'aerospace', 'featherweight']),
base('chelsea-screwless-rimless', 'Chelsea Featherweight Rimless', 'Silhouette Atelier', 'rimless', 'titanium', 'unisex', 259, 136, IMG.rimless, 4.7, 134, ['minimalist', 'screwless', 'ultralight']),
base('soho-bold-geometric', 'SoHo Flat-Top Geometric', 'Studio Null', 'geometric', 'acetate', 'unisex', 197, 140, IMG.geometric, 4.7, 98, ['modern', 'geometric', 'avant-garde'], { trending: true }),
base('bellamy-filigree-oval', 'Bellamy Filigree Oval', 'Céleste Paris', 'oval', 'metal', 'women', 148, 126, IMG.oval, 4.6, 112, ['vintage', 'petite', 'filigree']),
base('montmartre-sculpted-cateye', 'Montmartre Sculpted Cat-Eye', 'Maison Vue', 'cat-eye', 'acetate', 'women', 182, 134, IMG.catEye, 4.8, 178, ['cat-eye', 'statement', 'french'], { trending: true }),
base('tribeca-combination-browline', 'Tribeca Browline Rectangle', 'Gotham Optics', 'rectangle', 'mixed', 'men', 175, 138, IMG.rectangle, 4.7, 210, ['browline', 'combination', 'classic']),
base('kyoto-octagonal-titanium', 'Kyoto Milled Octagonal', 'Atelier Kanso', 'geometric', 'titanium', 'unisex', 276, 135, IMG.geometric, 4.9, 84, ['japanese-titanium', 'milled', 'octagonal']),
base('geneva-faceted-rimless', 'Geneva Faceted Pilot Rimless', 'Horlogerie Eyewear', 'rimless', 'titanium', 'men', 297, 142, IMG.rimless, 4.9, 142, ['luxury', 'horlogerie', 'faceted']),
base('sienna-beveled-butterfly', 'Sienna Beveled Butterfly Cat-Eye', 'Bellagio Luxury', 'cat-eye', 'mixed', 'women', 200, 132, IMG.catEye, 4.7, 126, ['butterfly', 'italian', 'beveled']),
base('oxford-oversized-deep-square', 'Oxford Deep Square Balancer', 'Savile Row Eyewear', 'square', 'acetate', 'men', 186, 148, IMG.square, 4.6, 94, ['wide-fit', 'deep-square', 'architectural']),
base('nordic-folded-steel-oval', 'Nordic Folded Steel Oval', 'Fjord Minimal', 'oval', 'metal', 'unisex', 219, 130, IMG.oval, 4.8, 106, ['minimalist', 'sheet-steel', 'berlin']),
base('iconica-slim-hex-wire', 'Iconica Slim Hexagonal Wire', 'Iconica Heritage', 'geometric', 'metal', 'unisex', 160, 138, IMG.geometric, 4.8, 230, ['hexagonal', 'slim-wire', 'heritage'], { trending: true }),
base('hampton-narrow-rectangle', 'Hampton Tailored Rectangle', 'Montauk Optical', 'rectangle', 'acetate', 'women', 154, 124, IMG.rectangle, 4.7, 118, ['petite', 'tailored', 'rectangle']),
base('monaco-grand-double-bridge', 'Monaco Grand Double-Bridge Aviator', 'Riviera Classics', 'aviator', 'mixed', 'men', 245, 146, IMG.aviator, 4.8, 156, ['double-bridge', 'grand-aviator', 'riviera'])];


export function getProductById(id: string): Product | undefined {
  return PRODUCTS.find((p) => p.id === id);
}
