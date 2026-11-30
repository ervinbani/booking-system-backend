// API messages by language. Keys are stable and returned to clients as `code`.
// Placeholders like {field} are filled in by t().
export const messages = {
  en: {
    'health.ok': 'API is running',

    'errors.routeNotFound': 'Not found',
    'errors.internal': 'Internal Server Error',
    'errors.invalidJson': 'Malformed JSON body',
    'errors.duplicate': '{field} is already in use',
    'errors.invalidField': 'Invalid {field}',
    'errors.tooManyRequests': 'Too many requests, try again later',

    'validation.failed': 'Validation failed',
    'validation.invalidId': 'Invalid id',
    'validation.checkOutAfterCheckIn': 'checkOut must be after checkIn',
    'validation.slugFormat': 'Lowercase letters, numbers and hyphens only',

    'auth.required': 'Authentication required',
    'auth.invalidToken': 'Invalid or expired token',
    'auth.invalidCredentials': 'Invalid credentials',
    'auth.tooManyAttempts': 'Too many attempts, try again later',
    'auth.userDisabled': 'User not found or disabled',
    'auth.passwordChanged': 'Password changed, please log in again',
    'auth.wrongCurrentPassword': 'Current password is incorrect',
    'auth.refreshMissing': 'Refresh token missing',
    'auth.invalidRefreshToken': 'Invalid or expired refresh token',
    'auth.refreshReused': 'Refresh token is no longer valid, please log in again',
    'auth.forbidden': 'You do not have permission to do this',

    'room.notFound': 'Room not found',
    'room.inactive': 'Room is not active',
    'room.overCapacity': 'Room capacity is {capacity} guests',
    'room.unavailable': 'Room is not available for the selected dates',
    'room.hasActiveBookings': 'Room has active bookings; deactivate it instead',
    'room.busy': 'Room is busy, please try again',

    'booking.notFound': 'Booking not found',
    'booking.notEditable': 'A {status} booking cannot be modified',
    'booking.invalidTransition': 'Cannot change status from {from} to {to}',

    'user.notFound': 'User not found',
    'user.cannotAssignRole': 'You cannot assign the {role} role',
    'user.cannotEditSelf': 'Use the profile endpoints to change your own account',
    'user.cannotManage': 'You cannot manage this user',
    'user.passwordReset': 'Password reset; existing sessions are revoked',
  },

  it: {
    'health.ok': 'API attiva',

    'errors.routeNotFound': 'Risorsa non trovata',
    'errors.internal': 'Errore interno del server',
    'errors.invalidJson': 'Corpo JSON non valido',
    'errors.duplicate': '{field} è già in uso',
    'errors.invalidField': '{field} non valido',
    'errors.tooManyRequests': 'Troppe richieste, riprova più tardi',

    'validation.failed': 'Dati non validi',
    'validation.invalidId': 'Id non valido',
    'validation.checkOutAfterCheckIn': 'La data di check-out deve essere successiva al check-in',
    'validation.slugFormat': 'Solo lettere minuscole, numeri e trattini',

    'auth.required': 'Autenticazione richiesta',
    'auth.invalidToken': 'Token non valido o scaduto',
    'auth.invalidCredentials': 'Credenziali non valide',
    'auth.tooManyAttempts': 'Troppi tentativi, riprova più tardi',
    'auth.userDisabled': 'Utente non trovato o disattivato',
    'auth.passwordChanged': "Password modificata, effettua di nuovo l'accesso",
    'auth.wrongCurrentPassword': 'La password attuale non è corretta',
    'auth.refreshMissing': 'Refresh token mancante',
    'auth.invalidRefreshToken': 'Refresh token non valido o scaduto',
    'auth.refreshReused': "Il refresh token non è più valido, effettua di nuovo l'accesso",
    'auth.forbidden': 'Non hai i permessi per questa operazione',

    'room.notFound': 'Camera non trovata',
    'room.inactive': 'La camera non è attiva',
    'room.overCapacity': 'La camera può ospitare al massimo {capacity} persone',
    'room.unavailable': 'La camera non è disponibile per le date selezionate',
    'room.hasActiveBookings': 'La camera ha prenotazioni attive: disattivala invece di eliminarla',
    'room.busy': "La camera è impegnata in un'altra operazione, riprova",

    'booking.notFound': 'Prenotazione non trovata',
    'booking.notEditable': 'Una prenotazione in stato {status} non può essere modificata',
    'booking.invalidTransition': 'Impossibile passare dallo stato {from} a {to}',

    'user.notFound': 'Utente non trovato',
    'user.cannotAssignRole': 'Non puoi assegnare il ruolo {role}',
    'user.cannotEditSelf': 'Per modificare il tuo account usa gli endpoint del profilo',
    'user.cannotManage': 'Non puoi gestire questo utente',
    'user.passwordReset': 'Password reimpostata; le sessioni esistenti sono state chiuse',
  },

  es: {
    'health.ok': 'API en funcionamiento',

    'errors.routeNotFound': 'Recurso no encontrado',
    'errors.internal': 'Error interno del servidor',
    'errors.invalidJson': 'Cuerpo JSON mal formado',
    'errors.duplicate': '{field} ya está en uso',
    'errors.invalidField': '{field} no válido',
    'errors.tooManyRequests': 'Demasiadas solicitudes, inténtalo más tarde',

    'validation.failed': 'Datos no válidos',
    'validation.invalidId': 'Id no válido',
    'validation.checkOutAfterCheckIn': 'La fecha de salida debe ser posterior a la de entrada',
    'validation.slugFormat': 'Solo letras minúsculas, números y guiones',

    'auth.required': 'Se requiere autenticación',
    'auth.invalidToken': 'Token no válido o caducado',
    'auth.invalidCredentials': 'Credenciales no válidas',
    'auth.tooManyAttempts': 'Demasiados intentos, inténtalo más tarde',
    'auth.userDisabled': 'Usuario no encontrado o desactivado',
    'auth.passwordChanged': 'Contraseña cambiada, inicia sesión de nuevo',
    'auth.wrongCurrentPassword': 'La contraseña actual no es correcta',
    'auth.refreshMissing': 'Falta el token de actualización',
    'auth.invalidRefreshToken': 'Token de actualización no válido o caducado',
    'auth.refreshReused': 'El token de actualización ya no es válido, inicia sesión de nuevo',
    'auth.forbidden': 'No tienes permiso para realizar esta acción',

    'room.notFound': 'Habitación no encontrada',
    'room.inactive': 'La habitación no está activa',
    'room.overCapacity': 'La habitación admite como máximo {capacity} huéspedes',
    'room.unavailable': 'La habitación no está disponible para las fechas seleccionadas',
    'room.hasActiveBookings': 'La habitación tiene reservas activas: desactívala en lugar de eliminarla',
    'room.busy': 'La habitación está ocupada por otra operación, inténtalo de nuevo',

    'booking.notFound': 'Reserva no encontrada',
    'booking.notEditable': 'Una reserva en estado {status} no se puede modificar',
    'booking.invalidTransition': 'No se puede cambiar el estado de {from} a {to}',

    'user.notFound': 'Usuario no encontrado',
    'user.cannotAssignRole': 'No puedes asignar el rol {role}',
    'user.cannotEditSelf': 'Para modificar tu propia cuenta usa los endpoints del perfil',
    'user.cannotManage': 'No puedes gestionar este usuario',
    'user.passwordReset': 'Contraseña restablecida; se han cerrado las sesiones existentes',
  },
};
