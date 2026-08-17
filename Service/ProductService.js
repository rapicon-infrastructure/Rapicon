import { authorizedFetch } from "../utils/apiClient";

const API_BASE_URL = 'https://rapiconinfra.com';

export const ProductService = {

  // Get all designs
  getAllDesigns: async (page, size) => {
    try {
      const response = await fetch(`${API_BASE_URL}/api/admin/designs/approved?status=APPROVED&page=${page}&size=${size}`, {
        method: 'GET',
        headers: {
          'Content-Type': 'application/json',
        }
      });
      
      if (!response.ok) {
        throw new Error('Failed to fetch designs');
      }

      const result= await response.json();
      return result;
    } catch (error) {
      console.error('Error fetching designs:', error);
      throw error;
    }
  },

  // Get design by ID
  getDesignById: async (id) => {
    const response = await authorizedFetch(`${API_BASE_URL}/api/admin/fetch/${id}`,{
      method: 'GET',
      headers: {
        'Content-Type': 'application/json',
      }
    });
    if (!response.ok) throw new Error('Design not found');
    return await response.json();
  },
};