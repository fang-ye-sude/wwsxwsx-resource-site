const { createStore } = require('./store');
const { createPaymentGateway } = require('./payment-gateway');

function createAppServices(config) {
  const paymentGateway = createPaymentGateway(config);
  const store = createStore(config, { paymentGateway });

  return {
    store,
    paymentGateway,
  };
}

module.exports = { createAppServices };
