const mongoose = require('mongoose');

const RideSchema = new mongoose.Schema({
    user_id: { type: String, required: false },
    source: {
        lat: Number,
        lng: Number,
        address: String
    },
    destination: {
        lat: Number,
        lng: Number,
        address: String
    },
    distance_km: Number,
    duration_min: Number,
    providers: [{
        name: String, // e.g. Uber, Ola
        mode: String, // e.g. Bike, Auto, Car
        price: Number,
        currency: { type: String, default: 'INR' },
        deep_link: String
    }],
    timestamp: { type: Date, default: Date.now }
});

module.exports = mongoose.model('Ride', RideSchema);
