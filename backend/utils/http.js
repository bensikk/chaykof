// Помилка, текст якої можна показати клієнту
class HttpError extends Error {
  constructor(status, message) {
    super(message);
    this.status = status;
  }
}

// Express 4 не ловить помилки async-обробників: передаємо їх у загальний обробник
const asyncHandler = (fn) => (req, res, next) => {
  Promise.resolve(fn(req, res, next)).catch(next);
};

// Повертає додатне ціле число або null
const toPositiveInt = (value) => {
  const n = Number(value);
  return Number.isInteger(n) && n > 0 ? n : null;
};

// id з URL: якщо він некоректний, такого запису точно немає
const parseId = (value, notFoundMessage = 'Not found') => {
  const id = toPositiveInt(value);
  if (!id) {
    throw new HttpError(404, notFoundMessage);
  }
  return id;
};

module.exports = { HttpError, asyncHandler, toPositiveInt, parseId };
