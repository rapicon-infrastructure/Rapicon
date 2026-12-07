import { authorizedFetch } from "../utils/apiClient";

const API_BASE_URL = 'https://rapiconinfra.com';

export const AiPlanService = {

  // Get all AI plans
  getPlans: async () => {
    try {
      const response = await fetch(`${API_BASE_URL}/api/admin/ai/plans`, {
        method: 'GET',
      });
      
      if (!response.ok) {
        throw new Error('Failed to fetch AI plans');
      }

      const result= await response.json();
      return result;
    } catch (error) {
      console.error('Error fetching AI plans:', error);
      throw error;
    }
  },

  createOrder: async (request) => {
    try{
      const response = await authorizedFetch(`${API_BASE_URL}/api/ai/order`, {
        method: 'POST',
        body: JSON.stringify(request)
      });

      if(!response.ok) {
        const errorData = await response.json();
        throw new Error(errorData.message || 'Failed to create order');
      }

      return await response.json();
    } catch (error) {
      console.error('Error creating order:', error);
      throw error;
    }
  },

  applyPromoCode: async (code, packageName) => {
    try {
      const response = await authorizedFetch(`${API_BASE_URL}/api/promo/redeem`,{
        method: 'POST',
        body: JSON.stringify({ code, packageName })
      });

      if(!response.ok) {
        const errorData = await response.json();
        throw new Error(errorData.message || 'Failed to apply promo code');
      }
      return await response.json().catch(() => null);
    } catch (error) {
      console.error('Error applying promo code:', error);
      throw error;
    }
  },

  completeOrder: async (request) => {
    try{
      const response = await authorizedFetch(`${API_BASE_URL}/api/ai/verify-payment`, {
        method: 'POST',
        body: JSON.stringify(request)
      });

      if(!response.ok){
        const error = await response.json();
        throw new Error(error.message || 'Failed to complete the order');
      }

      return await response.json();
    }catch(e){
      console.error('Error completing order');
      throw error;
    }
  }

};