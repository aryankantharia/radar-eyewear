import {test} from 'node:test';
import React from 'react';
import assert from 'node:assert/strict';
import {renderToString} from 'react-dom/server';
import {createRootRoute,createRoute,createRouter,RouterProvider,createMemoryHistory} from '@tanstack/react-router';
import {AuthProvider} from '../src/contexts/AuthContext';
import {CartProvider} from '../src/contexts/CartContext';
import {FaceProfileProvider} from '../src/contexts/FaceProfileContext';
import {Layout} from '../src/components/layout/Layout';
import {Home} from '../src/pages/Home';
import {Shop} from '../src/pages/Shop';
import {Cart} from '../src/pages/Cart';
import {Login} from '../src/pages/Login';
import {Register} from '../src/pages/Register';
import {Scan} from '../src/pages/Scan';
import {Recommendations} from '../src/pages/Recommendations';
import {Privacy} from '../src/pages/Privacy';
import {NotFound} from '../src/pages/NotFound';
import {parseSearch,stringifySearch} from '../src/utils/searchParams';

async function setup(url:string) {
  const root=createRootRoute({component:Layout,notFoundComponent:NotFound});
  const routeDefs=[['/',Home],['/shop',Shop],['/cart',Cart],['/login',Login],['/register',Register],['/scan',Scan],['/recommendations',Recommendations],['/privacy',Privacy]] as const;
  const router=createRouter({routeTree:root.addChildren(routeDefs.map(([path,component])=>createRoute({getParentRoute:()=>root,path,component}))),history:createMemoryHistory({initialEntries:[url]}),parseSearch,stringifySearch});
  await router.load();
  const render=()=>renderToString(<AuthProvider><CartProvider><FaceProfileProvider><RouterProvider router={router}/></FaceProfileProvider></CartProvider></AuthProvider>);
  return {router,render};
}
for(const [url,heading] of [['/','Find your fit'],['/cart','Your cart is empty'],['/login','Welcome back'],['/register','Create your account'],['/scan','Before we scan your face'],['/recommendations','No face profile yet'],['/privacy','Your face. Your data.'],['/backend','This page is out of sight.'],['/missing','This page is out of sight.']]) {
  test(`server render ${url}`,async()=>{const {render}=await setup(url);const html=render();assert.ok(html.includes(heading));assert.ok(html.includes('main-content'));});
}
test('URL filters render and update without remounting to a different route',async()=>{
  const {router,render}=await setup('/shop?shape=round&shape=square');
  assert.equal((render().match(/checked=""/g)??[]).length,2);
  await router.navigate({href:'/shop?shape=aviator'});
  let html=render();assert.equal((html.match(/checked=""/g)??[]).length,1);assert.equal((html.match(/aria-current="page"/g)??[]).length,1);
  await router.navigate({href:'/shop'});
  html=render();assert.equal((html.match(/checked=""/g)??[]).length,0);
});
