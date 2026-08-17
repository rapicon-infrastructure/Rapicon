import { authorizedFetch } from "../utils/apiClient";

const API_BASE_URL = 'https://rapiconinfra.com/api/v1';

export const PackageService = {

    // Fetch all packages with pagination
    getAllPackages: async () => {
        try{
            const response = await authorizedFetch(`${API_BASE_URL}/packages`, {
                method: 'GET',
                headers: {
                    'Content-Type': 'application/json',
                },
            });

            if (!response.ok) {
                throw new Error(`Failed to fetch packages: ${response.status}`);
            }

            const text = await response.json();
            if (!text) {
                throw new Error('Empty response from server');
            }

            return text;
        } catch (error) {
            console.error('Error fetching packages:', error);
            throw error;
        }
    },
}