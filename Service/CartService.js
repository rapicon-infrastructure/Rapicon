import { authorizedFetch } from "../utils/apiClient";

const API_BASE_URL = 'https://rapiconinfra.com';

export const CartService = {

  // Get all cart items
  getAllCartItems: async (userId) => {
    try {
      const response = await authorizedFetch(`${API_BASE_URL}/api/cart/items?user_id=${userId}`, {
        method: 'GET',
      });
      
      if (!response.ok) {
        throw new Error('Failed to fetch cart items');
      }

      const result= await response.json();
      return result;
    } catch (error) {
      console.error('Error fetching cart items:', error);
      throw error;
    }
  },

  // add item to cart
  addItemToCart: async (data) => {
    const response = await authorizedFetch(`${API_BASE_URL}/api/cart/addItem`,{
      method: 'POST',
      body: JSON.stringify(data)
    });

    if (!response.ok) throw new Error('Design not added to cart');

    return await response.json();
  },

  // Delete cart item
  deleteCartItem: async (id) => {
    const response = await authorizedFetch(`${API_BASE_URL}/api/cart/delete?id=${id}`, {
      method: 'DELETE'
    });
    
    if (!response.ok) throw new Error('Failed to delete cart item');
    return true;
  }
};