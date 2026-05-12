import React, { createContext, useContext, useState, useEffect } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';

type Item = { product_id: string; name: string; name_ar?: string; image_url?: string;
  quantity: number; price: number; is_wholesale: boolean };

const CartCtx = createContext<any>(null);

export const CartProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [items, setItems] = useState<Item[]>([]);
  useEffect(() => { AsyncStorage.getItem('cart').then(v => v && setItems(JSON.parse(v))); }, []);
  const save = async (next: Item[]) => { setItems(next); await AsyncStorage.setItem('cart', JSON.stringify(next)); };
  const add = (it: Item) => {
    const idx = items.findIndex(x => x.product_id === it.product_id && x.is_wholesale === it.is_wholesale);
    if (idx >= 0) { const c = [...items]; c[idx].quantity += it.quantity; save(c); }
    else save([...items, it]);
  };
  const remove = (pid: string, wholesale: boolean) =>
    save(items.filter(x => !(x.product_id === pid && x.is_wholesale === wholesale)));
  const updateQty = (pid: string, wholesale: boolean, qty: number) => {
    const c = items.map(x => x.product_id === pid && x.is_wholesale === wholesale ? { ...x, quantity: qty } : x);
    save(c);
  };
  const clear = () => save([]);
  const total = items.reduce((s, x) => s + x.price * x.quantity, 0);
  return <CartCtx.Provider value={{ items, add, remove, updateQty, clear, total }}>{children}</CartCtx.Provider>;
};

export const useCart = () => useContext(CartCtx);
