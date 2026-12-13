export interface Address {
  email?: string;
  fullName: string;
  line1: string;
  line2?: string;
  city: string;
  state: string;
  postalCode: string;
  country: string;
}

export interface OrderItem {
  productId: string;
  productName: string;
  image: string;
  variantColorName: string;
  lensOptionName: string;
  quantity: number;
  unitPrice: number;
}

export interface Order {
  id: string;
  createdAt: string;
  items: OrderItem[];
  subtotal: number;
  shipping: number;
  tax: number;
  total: number;
  address: Address;
  status: 'confirmed';
}

export interface User {
  id: string;
  name: string;
  email: string;
  role: 'customer' | 'admin';
  orders: Order[];
}
