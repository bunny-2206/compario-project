/**
 * Calculate traffic multiplier based on time of day and day of week
 * @returns {number} Traffic multiplier (0.9 - 1.3)
 */
function getTrafficMultiplier() {
    const now = new Date();
    const hour = now.getHours();
    const day = now.getDay(); // 0 = Sunday, 6 = Saturday
    const isWeekend = (day === 0 || day === 6);

    let trafficMultiplier;

    // Morning rush hour (8 AM - 11 AM)
    if (hour >= 8 && hour < 11) {
        trafficMultiplier = isWeekend ? 1.1 : 1.25; // Less traffic on weekends
    }
    // Evening rush hour (5 PM - 9 PM)
    else if (hour >= 17 && hour < 21) {
        trafficMultiplier = isWeekend ? 1.15 : 1.3; // Heavy evening traffic
    }
    // Late night / early morning (11 PM - 6 AM)
    else if (hour >= 23 || hour < 6) {
        trafficMultiplier = 0.9; // Low traffic
    }
    // Moderate traffic (rest of the day)
    else {
        trafficMultiplier = 1.0;
    }

    // Cap the multiplier to prevent unrealistic prices
    return Math.min(trafficMultiplier, 2.0);
}

/**
 * Calculate price with traffic-aware logic
 * @param {number} distanceKm - Distance in kilometers
 * @param {number} baseDurationMin - Base duration in minutes
 * @param {number} base - Base fare
 * @param {number} perKm - Rate per kilometer
 * @param {number} perMin - Rate per minute
 * @param {string} provider - Provider name (Uber, Ola, Rapido)
 * @returns {object} {price: number, duration: number, surge: number}
 */
function calculatePrice(distanceKm, baseDurationMin, base, perKm, perMin, provider = '') {
    const trafficMultiplier = getTrafficMultiplier();

    // Apply traffic to duration
    const adjustedDuration = Math.round(baseDurationMin * trafficMultiplier);

    // Calculate base fare
    let baseFare = base + (distanceKm * perKm) + (adjustedDuration * perMin);

    // Provider-specific surge (Uber surges more aggressively)
    let providerSurge = 1.0;
    if (provider === 'Uber' && trafficMultiplier > 1.2) {
        providerSurge = 1.15; // Extra 15% surge for Uber
    }

    // Final price with traffic and provider surge
    const finalPrice = Math.round(baseFare * trafficMultiplier * providerSurge);

    return {
        price: finalPrice,
        duration: adjustedDuration,
        surge: parseFloat((trafficMultiplier * providerSurge).toFixed(2))
    };
}

module.exports = { calculatePrice, getTrafficMultiplier };
