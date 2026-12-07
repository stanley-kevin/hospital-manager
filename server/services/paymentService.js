const crypto = require('crypto');
const Razorpay = require('razorpay');

function getRazorpayClient() {
    const keyId = process.env.RAZORPAY_KEY_ID;
    const keySecret = process.env.RAZORPAY_KEY_SECRET;
    if (keyId && keySecret) {
        return {
            mode: 'razorpay',
            keyId,
            keySecret,
            client: new Razorpay({ key_id: keyId, key_secret: keySecret }),
        };
    }
    return {
        mode: 'sandbox',
        keyId: 'rzp_test_sandbox_mode',
        keySecret: process.env.JWT_SECRET || 'sandbox_pharmacy_secret',
        client: null,
    };
}

async function createGatewayOrder({ orderNumber, totalAmount }) {
    const gw = getRazorpayClient();
    const amountPaise = Math.round(Number(totalAmount) * 100);

    if (gw.mode === 'razorpay') {
        const rzpOrder = await gw.client.orders.create({
            amount: amountPaise,
            currency: 'INR',
            receipt: orderNumber,
        });
        return {
            mode: 'razorpay',
            keyId: gw.keyId,
            gatewayOrderId: rzpOrder.id,
            amount: amountPaise,
            currency: 'INR',
        };
    }

    // Sandbox / Test Gateway Mode when Razorpay keys are not configured
    const sandboxOrderId = `order_sandbox_${crypto.randomBytes(8).toString('hex')}`;
    return {
        mode: 'sandbox',
        keyId: gw.keyId,
        gatewayOrderId: sandboxOrderId,
        amount: amountPaise,
        currency: 'INR',
    };
}

function generateSandboxSignature({ gatewayOrderId, gatewayPaymentId }) {
    const gw = getRazorpayClient();
    return crypto
        .createHmac('sha256', gw.keySecret)
        .update(`${gatewayOrderId}|${gatewayPaymentId}`)
        .digest('hex');
}

function verifyGatewaySignature({ gatewayOrderId, gatewayPaymentId, signature }) {
    const gw = getRazorpayClient();
    const expected = crypto
        .createHmac('sha256', gw.keySecret)
        .update(`${gatewayOrderId}|${gatewayPaymentId}`)
        .digest('hex');

    if (!signature || expected.length !== signature.length) return false;
    return crypto.timingSafeEqual(Buffer.from(expected), Buffer.from(signature));
}

module.exports = {
    createGatewayOrder,
    generateSandboxSignature,
    verifyGatewaySignature,
    getRazorpayClient,
};

