const axios = require('axios');

/**
 * Decode a polyline-encoded string into [{lat, lng}] coordinates
 */
function decodePoly(encoded) {
    const coords = [];
    let index = 0, lat = 0, lng = 0;
    while (index < encoded.length) {
        let b, shift = 0, result = 0;
        do { b = encoded.charCodeAt(index++) - 63; result |= (b & 0x1f) << shift; shift += 5; } while (b >= 0x20);
        lat += (result & 1) ? ~(result >> 1) : (result >> 1);
        shift = 0; result = 0;
        do { b = encoded.charCodeAt(index++) - 63; result |= (b & 0x1f) << shift; shift += 5; } while (b >= 0x20);
        lng += (result & 1) ? ~(result >> 1) : (result >> 1);
        coords.push([lat / 1e5, lng / 1e5]);
    }
    return coords;
}

/**
 * Get route information + geometry using OSRM
 * @param {object} start - {lat, lng}
 * @param {object} end - {lat, lng}
 * @returns {Promise<{distance_km, duration_min, geometry: [[lat,lng],...]}>}
 */
async function getRoute(start, end) {
    try {
        const url = `https://router.project-osrm.org/route/v1/driving/${start.lng},${start.lat};${end.lng},${end.lat}?overview=full&geometries=polyline`;

        const response = await axios.get(url);

        if (response.data && response.data.routes && response.data.routes.length > 0) {
            const route = response.data.routes[0];
            const geometry = decodePoly(route.geometry);
            return {
                distance_km: (route.distance / 1000).toFixed(2),
                duration_min: Math.round(route.duration / 60),
                geometry // array of [lat, lng] pairs for the polyline
            };
        }

        throw new Error('Route not found');
    } catch (error) {
        console.error('Routing error:', error.message);
        throw error;
    }
}

module.exports = { getRoute };
