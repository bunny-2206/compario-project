const axios = require('axios');

/**
 * Geocode an address to coordinates using Nominatim (OpenStreetMap)
 * Restricted to Hyderabad, India for highly accurate local results
 * @param {string} address - The address to geocode
 * @returns {Promise<{lat: number, lng: number}>}
 */
async function geocode(address) {
    try {
        const response = await axios.get('https://nominatim.openstreetmap.org/search', {
            params: {
                q: address + ', Hyderabad, India',
                format: 'json',
                limit: 1,
                countrycodes: 'in',
                addressdetails: 1
            },
            headers: {
                'User-Agent': 'Compario-App/1.0'
            }
        });

        if (response.data && response.data.length > 0) {
            const result = response.data[0];
            return {
                lat: parseFloat(result.lat),
                lng: parseFloat(result.lon)
            };
        }

        throw new Error(`Location not found: "${address}"`);
    } catch (error) {
        console.error('Geocoding error:', error.message);
        throw error;
    }
}

module.exports = { geocode };
