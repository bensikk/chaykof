import React, { useEffect, useState } from 'react';
import api, { getErrorMessage } from '../api/client';
import { reloadCafeInfo } from '../hooks/useCafeInfo';

const FIELDS = [
  { key: 'name', label: 'Назва кафе' },
  { key: 'address', label: 'Адреса' },
  { key: 'phone', label: 'Телефон' },
  { key: 'wifi', label: 'Wi-Fi (мережа / пароль)' },
  { key: 'mapUrl', label: 'Посилання на Google Maps', type: 'url' },
  { key: 'instagram', label: 'Instagram', type: 'url' },
  { key: 'facebook', label: 'Facebook', type: 'url' },
];

// Понеділок першим, як звично в Україні
const DAYS = [1, 2, 3, 4, 5, 6, 0];
const DAY_NAMES = ['Неділя', 'Понеділок', 'Вівторок', 'Середа', 'Четвер', "П'ятниця", 'Субота'];

const emptyForm = () => Object.fromEntries(FIELDS.map((f) => [f.key, '']));

// Інформація про кафе, яку бачать гості у футері.
// Порожнє поле = дані з choiceqr (вони підставлені сірим підказкою).
export default function CafeInfoEditor() {
  const [open, setOpen] = useState(false);
  const [imported, setImported] = useState(null);
  const [form, setForm] = useState(emptyForm);
  const [workTime, setWorkTime] = useState(null); // null — графік з choiceqr
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!open || imported) return;
    api.get('/settings/cafe/admin')
      .then(({ data }) => {
        setImported(data.imported);
        setForm({ ...emptyForm(), ...Object.fromEntries(FIELDS.map((f) => [f.key, data.admin[f.key] || ''])) });
        setWorkTime(data.admin.workTime || null);
      })
      .catch((err) => alert(getErrorMessage(err, 'Не вдалося завантажити інформацію')));
  }, [open, imported]);

  const ownSchedule = workTime !== null;

  const toggleOwnSchedule = (checked) => {
    setWorkTime(checked ? (imported?.workTime || []).map((d) => ({
      day: d.day, active: d.active, from: d.from || '09:00', till: d.till || '21:00',
    })) : null);
  };

  const updateDay = (day, patch) => {
    setWorkTime((prev) => prev.map((d) => (d.day === day ? { ...d, ...patch } : d)));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      await api.put('/settings/cafe', { ...form, workTime });
      await reloadCafeInfo();
      alert('Інформацію збережено');
    } catch (err) {
      alert('Помилка: ' + getErrorMessage(err));
    } finally {
      setSaving(false);
    }
  };

  return (
    <section className="cafe-info-editor">
      <button type="button" className="btn btn-secondary" onClick={() => setOpen(!open)}>
        {open ? 'Сховати' : 'ℹ️ Інформація про кафе'}
      </button>

      {open && imported && (
        <form className="product-form cafe-info-form" onSubmit={handleSubmit}>
          <h2>Інформація про кафе</h2>
          <p className="sync-info">
            Порожнє поле — береться з choiceqr (показано сірим). Те, що ви впишете, оновлення меню не перезапише.
          </p>

          <div className="cafe-info-grid">
            {FIELDS.map((f) => (
              <div className="form-group" key={f.key}>
                <label htmlFor={`cafe-${f.key}`}>{f.label}</label>
                <input
                  id={`cafe-${f.key}`}
                  type={f.type || 'text'}
                  value={form[f.key]}
                  placeholder={imported[f.key] || '—'}
                  onChange={(e) => setForm({ ...form, [f.key]: e.target.value })}
                />
              </div>
            ))}
          </div>

          <label className="label-checkbox">
            <input type="checkbox" checked={ownSchedule} onChange={(e) => toggleOwnSchedule(e.target.checked)} />
            Свій графік роботи (інакше — з choiceqr)
          </label>

          {ownSchedule && (
            <div className="work-time-editor">
              {DAYS.map((day) => {
                const d = workTime.find((w) => w.day === day);
                if (!d) return null;
                return (
                  <div className="work-time-row" key={day}>
                    <label className="label-checkbox">
                      <input type="checkbox" checked={d.active} onChange={(e) => updateDay(day, { active: e.target.checked })} />
                      {DAY_NAMES[day]}
                    </label>
                    {d.active ? (
                      <>
                        <input type="time" value={d.from || ''} required onChange={(e) => updateDay(day, { from: e.target.value })} />
                        <span>—</span>
                        <input type="time" value={d.till || ''} required onChange={(e) => updateDay(day, { till: e.target.value })} />
                      </>
                    ) : (
                      <span className="sync-info">вихідний</span>
                    )}
                  </div>
                );
              })}
            </div>
          )}

          <button type="submit" className="btn btn-primary" disabled={saving}>
            {saving ? 'Зберігаємо...' : 'Зберегти'}
          </button>
        </form>
      )}
    </section>
  );
}
