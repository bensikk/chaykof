// Позначки страв (як на choiceqr)
export const PRODUCT_LABELS = {
  new: { text: 'Новинка', icon: '✨' },
  spicy: { text: 'Гостре', icon: '🌶️' },
  'middle-spicy': { text: 'Середньо-гостре', icon: '🌶' },
  vegetarian: { text: 'Вегетаріанське', icon: '🥦' },
  vegan: { text: 'Веганське', icon: '🌱' },
};

export const ORDER_STATUSES = {
  pending: { label: 'Очікує', className: 'status-pending' },
  accepted: { label: 'Прийнято', className: 'status-accepted' },
  preparing: { label: 'Готується', className: 'status-preparing' },
  ready: { label: 'Готово', className: 'status-ready' },
  completed: { label: 'Завершено', className: 'status-completed' },
  cancelled: { label: 'Скасовано', className: 'status-cancelled' },
};
