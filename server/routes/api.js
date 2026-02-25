const router = require('express').Router();
const Ride = require('../models/Ride');
const { geocode } = require('../services/geocoding');
const { getRoute } = require('../services/routing');
const { calculatePrice } = require('../services/pricing');

router.post('/search', async (req, res) => {
    const { source, destination } = req.body;

    try {
        // Step 1: Geocode addresses to coordinates
        const [srcCoords, destCoords] = await Promise.all([
            geocode(source),
            geocode(destination)
        ]);

        // Step 2: Get real route information
        const routeInfo = await getRoute(srcCoords, destCoords);
        const distanceKm = parseFloat(routeInfo.distance_km);
        const baseDurationMin = routeInfo.duration_min;

        // Step 3: Define providers and their pricing
        const providers = [
            {
                name: 'Uber',
                modes: [
                    { type: 'Bike', base: 25, perKm: 6, perMin: 1 },
                    { type: 'Auto', base: 35, perKm: 12, perMin: 1.5 },
                    { type: 'Uber Go', base: 50, perKm: 16, perMin: 2.5 },
                    { type: 'Premier', base: 60, perKm: 19, perMin: 3 }
                ]
            },
            {
                name: 'Ola',
                modes: [
                    { type: 'Bike', base: 22, perKm: 6, perMin: 1 },
                    { type: 'Auto', base: 32, perKm: 11, perMin: 1.5 },
                    { type: 'Mini', base: 45, perKm: 15, perMin: 2 },
                    { type: 'Prime', base: 55, perKm: 18, perMin: 2.5 }
                ]
            },
            {
                name: 'Rapido',
                modes: [
                    { type: 'Bike', base: 18, perKm: 5, perMin: 0.8 },
                    { type: 'Auto', base: 30, perKm: 10, perMin: 1.5 },
                    { type: 'Cab', base: 45, perKm: 14, perMin: 2 }
                ]
            }
        ];

        const generateDeepLink = (provider, mode, src, dest) => {
            if (provider === 'Uber') {
                return `https://m.uber.com/ul/?action=setPickup&client_id=compario&pickup[latitude]=${src.lat}&pickup[longitude]=${src.lng}&dropoff[latitude]=${dest.lat}&dropoff[longitude]=${dest.lng}&product_id=${mode === 'Bike' ? 'bike_id' : 'car_id'}`;
            } else if (provider === 'Ola') {
                return `https://book.olacabs.com/?lat=${src.lat}&lng=${src.lng}&category=${mode.toLowerCase()}&utm_source=compario`;
            } else if (provider === 'Rapido') {
                return `rapido://book/ride?pickupLat=${src.lat}&pickupLng=${src.lng}&dropLat=${dest.lat}&dropLng=${dest.lng}`;
            }
            return '#';
        };

        // Step 4: Calculate prices with smart traffic logic
        const estimates = providers.map(p => ({
            provider: p.name,
            options: p.modes.map(m => {
                const priceInfo = calculatePrice(distanceKm, baseDurationMin, m.base, m.perKm, m.perMin, p.name);
                return {
                    mode: m.type,
                    price: priceInfo.price,
                    time: priceInfo.duration,
                    surge: priceInfo.surge,
                    deep_link: generateDeepLink(p.name, m.type, srcCoords, destCoords)
                };
            })
        }));

        // Step 5: Save to Database
        const flattenedOptions = [];
        estimates.forEach(p => {
            p.options.forEach(o => {
                flattenedOptions.push({
                    name: p.provider,
                    mode: o.mode,
                    price: o.price,
                    deep_link: o.deep_link
                });
            });
        });

        const newRide = new Ride({
            source: { ...srcCoords, address: source },
            destination: { ...destCoords, address: destination },
            distance_km: distanceKm,
            duration_min: baseDurationMin,
            providers: flattenedOptions
        });
        await newRide.save();

        res.json({
            distance_km: distanceKm,
            duration_min: baseDurationMin,
            start_location: srcCoords,
            end_location: destCoords,
            route_geometry: routeInfo.geometry,
            estimates: estimates
        });
    } catch (error) {
        console.error('Search error:', error);
        res.status(500).json({ error: 'Failed to process search. Please check your addresses.' });
    }
});

router.get('/history', async (req, res) => {
    try {
        const history = await Ride.find().sort({ timestamp: -1 }).limit(10);
        res.json(history);
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

module.exports = router;
