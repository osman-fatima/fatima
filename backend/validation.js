const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const PHONE_PATTERN = /^\+?[0-9 ()-]{7,20}$/;

function validEmail(value) {
  return typeof value === 'string'
    && value.trim().length <= 254
    && EMAIL_PATTERN.test(value.trim());
}

function validateSignup(body) {
  const fullName = typeof body?.fullName === 'string' ? body.fullName.trim() : '';
  const email = typeof body?.email === 'string' ? body.email.trim().toLowerCase() : '';
  const phone = typeof body?.phone === 'string' ? body.phone.trim() : '';
  const password = typeof body?.password === 'string' ? body.password : '';

  if (fullName.length < 2 || fullName.length > 120) {
    return { error: 'Name must be between 2 and 120 characters.' };
  }
  if (!validEmail(email)) {
    return { error: 'Enter a valid email address.' };
  }
  if (phone && !PHONE_PATTERN.test(phone)) {
    return { error: 'Enter a valid phone number.' };
  }
  if (password.length < 8 || password.length > 128) {
    return { error: 'Password must be 8 to 128 characters.' };
  }

  return { value: { fullName, email, phone, password } };
}

function validateAppointment(body, user, catalog) {
  const customerName = user?.full_name
    || (typeof body?.name === 'string' ? body.name.trim() : '');
  const email = user?.email
    || (typeof body?.email === 'string' ? body.email.trim().toLowerCase() : '');
  const phone = (user?.phone || (typeof body?.phone === 'string' ? body.phone.trim() : ''));
  const appointmentDate = typeof body?.date === 'string' ? body.date : '';
  const services = body?.services;
  const extras = body?.extras === undefined ? [] : body.extras;
  const note = typeof body?.note === 'string' ? body.note.trim() : '';
  const parsedDate = new Date(`${appointmentDate}T00:00:00Z`);

  if (customerName.length < 2 || customerName.length > 120) {
    return { error: 'Name must be between 2 and 120 characters.' };
  }
  if (!validEmail(email)) {
    return { error: 'Enter a valid email address.' };
  }
  if (!PHONE_PATTERN.test(phone)) {
    return { error: 'Enter a valid phone number.' };
  }
  if (!/^\d{4}-\d{2}-\d{2}$/.test(appointmentDate)
    || Number.isNaN(parsedDate.getTime())
    || parsedDate.toISOString().slice(0, 10) !== appointmentDate
    || appointmentDate < new Date().toISOString().slice(0, 10)) {
    return { error: 'Choose a valid appointment date that is not in the past.' };
  }
  if (!Array.isArray(services) || services.length < 1 || services.length > 4
    || new Set(services).size !== services.length
    || services.some((key) => !catalog.services.some((item) => item.key === key))) {
    return { error: 'Choose one or more valid services.' };
  }
  if (!Array.isArray(extras) || extras.length > 3
    || new Set(extras).size !== extras.length
    || extras.some((key) => !catalog.extras.some((item) => item.key === key))) {
    return { error: 'Choose valid appointment extras.' };
  }
  if (note.length > 1000) {
    return { error: 'Notes must be 1000 characters or fewer.' };
  }

  const selectedServices = catalog.services.filter((item) => services.includes(item.key));
  const selectedExtras = catalog.extras.filter((item) => extras.includes(item.key));
  const totalPrice = [...selectedServices, ...selectedExtras]
    .reduce((total, item) => total + item.price, 0);

  return {
    value: {
      userId: user?.id || null,
      customerName,
      email,
      phone,
      appointmentDate,
      services: selectedServices,
      extras: selectedExtras,
      note,
      totalPrice,
    },
  };
}

module.exports = { validateSignup, validateAppointment };
