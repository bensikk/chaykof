// Перемикачі можливостей сайту (через backend/.env)

// Онлайн-замовлення. Вимкнено за замовчуванням: сайт працює як візитка з меню.
// Щоб увімкнути кошик, замовлення й реєстрацію гостей: ORDERS_ENABLED=true
const ordersEnabled = process.env.ORDERS_ENABLED === 'true';

module.exports = { ordersEnabled };
