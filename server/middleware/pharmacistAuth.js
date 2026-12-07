const jwt = require('jsonwebtoken');

/**
 * protectPharmacist — verifies the pharmacist-specific JWT.
 * Strictly separates licensed pharmacist verification authority from general admin accounts.
 */
const protectPharmacist = (req, res, next) => {
    try {
        let token;
        if (
            req.headers.authorization &&
            req.headers.authorization.startsWith('Bearer ')
        ) {
            token = req.headers.authorization.split(' ')[1];
        }

        if (!token) {
            return res.status(401).json({ success: false, message: 'No pharmacist token provided' });
        }

        const decoded = jwt.verify(token, process.env.JWT_SECRET);

        if (decoded.role !== 'pharmacist' || !decoded.pharmacistId) {
            return res.status(403).json({
                success: false,
                message: 'Access denied. Licensed pharmacist authorization required.',
            });
        }

        req.pharmacist = {
            id: decoded.pharmacistId,
            email: decoded.email,
            name: decoded.name,
            licenseNumber: decoded.licenseNumber,
            role: 'pharmacist',
        };
        next();
    } catch (err) {
        return res.status(401).json({ success: false, message: 'Pharmacist token invalid or expired' });
    }
};

/**
 * protectPharmacistOrAdmin — allows either a licensed pharmacist or a general admin
 * for operational tasks (inventory, order dispatch, audit log viewing) — NEVER for Rx approval.
 */
const protectPharmacistOrAdmin = (req, res, next) => {
    try {
        let token;
        if (
            req.headers.authorization &&
            req.headers.authorization.startsWith('Bearer ')
        ) {
            token = req.headers.authorization.split(' ')[1];
        }

        if (!token) {
            return res.status(401).json({ success: false, message: 'Authorization token required' });
        }

        const decoded = jwt.verify(token, process.env.JWT_SECRET);

        if (decoded.role === 'pharmacist' && decoded.pharmacistId) {
            req.actor = {
                type: 'pharmacist',
                id: String(decoded.pharmacistId),
                email: decoded.email,
                name: decoded.name,
            };
            return next();
        }

        if (decoded.role === 'admin') {
            req.actor = {
                type: 'admin',
                id: decoded.email || 'admin',
                email: decoded.email,
                name: 'Administrator',
            };
            return next();
        }

        return res.status(403).json({ success: false, message: 'Access denied.' });
    } catch (err) {
        return res.status(401).json({ success: false, message: 'Token invalid or expired' });
    }
};

module.exports = { protectPharmacist, protectPharmacistOrAdmin };

