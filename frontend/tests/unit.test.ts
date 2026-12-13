import {test} from 'node:test';
import assert from 'node:assert/strict';
import {PRODUCTS} from '../src/data/products';
import {getFitRating,getRecommendations} from '../src/utils/recommendationEngine';
import {bestVariantForUndertone} from '../src/utils/colorHarmony';
import {orderTotals,validateTestPayment} from '../src/utils/checkout';
import {validateRegistration,demoPasswordHash} from '../src/utils/demoAuth';
import {clampQuantity,readStored,writeStored} from '../src/utils/storage';
import {validFaceProfile} from '../src/utils/profile';
import {fetchProducts,createOrder} from '../src/utils/api';
import type {CartLine} from '../src/types/cart';
import type {FaceProfile} from '../src/types/faceProfile';
import type {Order} from '../src/types/user';
import {parseSearch,stringifySearch} from '../src/utils/searchParams';
import {formatInr} from '../src/utils/currency';
import {analyzeFace, type NormalizedLandmark} from '../src/utils/faceAnalysis';

const profile:FaceProfile = {faceShape:'oval',faceShapeConfidence:1,measurements:{faceWidthMm:136,faceHeightMm:184,jawWidthMm:118,foreheadWidthMm:122,pupillaryDistanceMm:63},sizeCategory:'medium',monkTone:5,undertone:'neutral',method:'manual',consentGiven:true,createdAt:'2026-10-02'};
test('URL round-trip retains multiple shape filters and numeric-looking search text',()=>{
  const query='?shape=round&shape=square&q=0012&sort=price-asc&page=2';
  assert.equal(stringifySearch(parseSearch(query)),query);
  assert.deepEqual(parseSearch(query).shape,['round','square']);
  assert.equal(parseSearch(query).q,'0012');
});
test('fit distinguishes tight from loose and respects boundary values',()=>{
  for(const [width,expected] of [[134,'Great'],[142,'Great'],[133,'Okay'],[146,'Okay'],[125,'Tight'],[147,'Loose']] as const) assert.equal(getFitRating(width,136),expected);
});
test('score breakdown uses 35/25/20/15/5 maxima, sums and ranks',()=>{
  const recs=getRecommendations(PRODUCTS,profile);
  recs.forEach((r,i)=>{assert.ok(r.matchScore>=0&&r.matchScore<=100);assert.equal(r.matchScore,Math.round(Object.values(r.breakdown).reduce((a,b)=>a+b,0)));assert.ok(r.breakdown.shape<=35&&r.breakdown.fit<=25&&r.breakdown.colour<=20&&r.breakdown.history<=15&&r.breakdown.popularity<=5);assert.equal(r.breakdown.history,7.5);if(i)assert.ok(recs[i-1].matchScore>=r.matchScore);});
});
test('history rewards real similarity and penalizes identical repurchases',()=>{
  const first=PRODUCTS[0];
  const order={items:[{productId:first.id}]} as Order;
  const results=getRecommendations(PRODUCTS,profile,[order],100);
  for(const r of results) assert.equal(r.breakdown.history,r.product.id===first.id?0:(r.product.shape===first.shape||r.product.material===first.material)?15:7.5);
});
test('neutral undertone does not penalize any colour family',()=>{
  const warm=PRODUCTS[0].variants.map(v=>({...v,colorTone:'warm' as const}));
  assert.equal(bestVariantForUndertone(warm,'neutral').points,25);
});
test('quantity remains integer 1–5',()=>{for(const [n,want] of [[0,1],[1.9,1],[99,5],[NaN,1]])assert.equal(clampQuantity(n),want);});
test('checkout has exact paise and INR free-shipping threshold',()=>{
  assert.deepEqual(orderTotals(14399.99),{subtotal:14399.99,shipping:768,tax:1152,total:16319.99});
  assert.deepEqual(orderTotals(14400),{subtotal:14400,shipping:0,tax:1152,total:15552});
  assert.match(formatInr(14208),/₹14,208/);
});
test('test payment validates success, decline, expiry and CVC',()=>{
  const now=new Date('2026-10-02');
  assert.equal(validateTestPayment('4242 4242 4242 4242','12/28','123',now),null);
  assert.match(validateTestPayment('4000 0000 0000 0002','12/28','123',now)!,/declined/);
  assert.ok(validateTestPayment('123','12/28','123',now));
  assert.ok(validateTestPayment('4242424242424242','13/28','123',now));
  assert.ok(validateTestPayment('4242424242424242','09/26','123',now));
  assert.ok(validateTestPayment('4242424242424242','12/28','x',now));
});
test('registration rejects missing name, invalid email and weak passwords',()=>{
  assert.equal(validateRegistration('Demo','demo@example.com','Demo1234'),null);
  assert.ok(validateRegistration(' ','demo@example.com','Demo1234'));
  assert.ok(validateRegistration('Demo','bad','Demo1234'));
  assert.ok(validateRegistration('Demo','demo@example.com','abcdefgh'));
});
test('demo password verifier distinguishes same-length anagrams and salts',async()=>{
  assert.notEqual(await demoPasswordHash('abc12345','salt'),await demoPasswordHash('cba12345','salt'));
  assert.notEqual(await demoPasswordHash('abc12345','salt'),await demoPasswordHash('abc12345','other'));
});
test('invalid or unconsented profiles are rejected',()=>{
  assert.ok(validFaceProfile(profile));assert.equal(validFaceProfile({}),false);
  assert.equal(validFaceProfile({...profile,consentGiven:false}),false);
  assert.equal(validFaceProfile({...profile,measurements:{...profile.measurements,faceWidthMm:900}}),false);
});
test('unavailable storage falls back without crashing',()=>{
  assert.deepEqual(readStored('key',[],Array.isArray),[]);assert.equal(writeStored('key',[]),false);
});
test('catalogue client sends filters to the real HTTP API',async()=>{
  const original=globalThis.fetch;
  let sent='';
  globalThis.fetch=async input=>{sent=String(input);return new Response(JSON.stringify({products:[],total:0,page:1,pageSize:100,totalPages:0}),{headers:{'Content-Type':'application/json'}});};
  try {
    await fetchProducts({shapes:['round','square'],maxPrice:13440,sort:'price-asc',pageSize:100});
    const url=new URL(sent,'http://localhost');
    assert.equal(url.pathname,'/api/products');
    assert.deepEqual(url.searchParams.getAll('shape'),['round','square']);
    assert.equal(url.searchParams.get('maxPrice'),'13440');
    assert.equal(url.searchParams.get('sort'),'price_asc');
  }finally{globalThis.fetch=original;}
});
test('checkout client sends only identifiers and token, never trusted prices or card data',async()=>{
  const original=globalThis.fetch;
  let body:Record<string,unknown>={};
  globalThis.fetch=async(_input,options)=>{body=JSON.parse(String(options?.body));return new Response(JSON.stringify({order:{id:'order-1',createdAt:'2026-10-15T10:00:00Z',items:[],subtotalPaise:0,shippingPaise:0,taxPaise:0,totalPaise:0,shippingAddress:{fullName:'Demo',email:'demo@example.com',addressLine1:'1 Example Road',city:'Surat',state:'Gujarat',postalCode:'395001',country:'India'}}}),{headers:{'Content-Type':'application/json'}});};
  try{
    await createOrder([{productId:'harper-round',variantId:'harper-round-tortoise',lensOptionId:'standard',quantity:1,price:0.01} as CartLine],{email:'demo@example.com',fullName:'Demo',line1:'1 Example Road',city:'Surat',state:'Gujarat',postalCode:'395001',country:'India'},'demo_success','request-123');
    assert.deepEqual(Object.keys(body).sort(),['items','paymentToken','requestId','shippingAddress']);
    assert.deepEqual(body.items,[{productId:'harper-round',variantId:'harper-round-tortoise',lensId:'standard',quantity:1}]);
  }finally{globalThis.fetch=original;}
});
test('API failures reject instead of silently using mock data',async()=>{
  const original=globalThis.fetch;
  globalThis.fetch=async()=>new Response(JSON.stringify({code:'database_error',message:'Database offline',details:null}),{status:503,headers:{'Content-Type':'application/json'}});
  try{await assert.rejects(fetchProducts(),/Database offline/);}finally{globalThis.fetch=original;}
});
test('T05: aspect-ratio-corrected face analysis stays within tolerance across repeated scans',()=>{
  const makeLandmarks=(jitter:number):NormalizedLandmark[]=>{
    const pts:NormalizedLandmark[]=Array.from({length:478},()=>({x:0.5,y:0.5,z:0}));
    pts[468]={x:0.42+jitter,y:0.42,z:0};
    pts[473]={x:0.58+jitter,y:0.42,z:0};
    pts[234]={x:0.33,y:0.48,z:0};
    pts[454]={x:0.67,y:0.48,z:0};
    pts[172]={x:0.36,y:0.66,z:0};
    pts[397]={x:0.64,y:0.66,z:0};
    pts[71]={x:0.35,y:0.34,z:0};
    pts[301]={x:0.65,y:0.34,z:0};
    pts[10]={x:0.50,y:0.20,z:0};
    pts[152]={x:0.50,y:0.80,z:0};
    return pts;
  };
  const sampler=()=>({r:190,g:155,b:125});
  const first=analyzeFace(makeLandmarks(0),640,480,sampler);
  const second=analyzeFace(makeLandmarks(0.002),640,480,sampler);
  assert.equal(first.faceShape,second.faceShape);
  assert.ok(Math.abs(first.measurements.faceWidthMm-second.measurements.faceWidthMm)<=3);
});
