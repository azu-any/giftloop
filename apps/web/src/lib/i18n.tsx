import type { SupportedLocale } from '@onlinedraw/shared';
import {
  createContext,
  type ReactNode,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from 'react';

const STORAGE_KEY = 'giftloop_lang';

const en = {
  a11y: {
    skipToContent: 'Skip to main content',
    closeModal: 'Close dialog',
    moveUp: 'Move item up',
    moveDown: 'Move item down',
    removeItem: 'Remove {name}',
  },
  nav: {
    howItWorks: 'How it works',
    faq: 'FAQ',
    organizerDashboard: 'Organizer Dashboard',
    privateGiftLink: 'Private Gift Link',
  },
  home: {
    eyebrow: 'Free Secret Santa & Gift Exchange',
    titleLead: 'Draw names with friends & family,',
    titleHighlight: 'right in WhatsApp.',
    subtitle:
      'No logins, no spammy emails, and no peeking. Great for friend groups, families, or coworkers—create your draw, share private links on WhatsApp, and let wish list alerts do the rest.',
    resumeTitle: 'Already started a draw?',
    resumeHintPrefix: 'Paste your private Admin Code or',
    resumeHintSuffix: 'link to jump back in.',
    resumePlaceholder: 'Paste code or URL...',
    resumeButton: 'Open',
    resumeError: 'Paste a valid Admin Code or /manage/... link.',
    createTitle: 'Start a new draw',
    createSubtitle: 'Name your exchange and add participants on the next screen.',
    drawNameLabel: 'Draw name *',
    drawNamePlaceholder: 'e.g., Holiday Gift Exchange 2026',
    budgetLabel: 'Spending budget (optional)',
    budgetPlaceholder: 'e.g., $35 or €30',
    eventDateLabel: 'Exchange date (optional)',
    notesLabel: 'Group note or rules (optional)',
    notesPlaceholder: "e.g., Bring wrapped gifts to Grandma's house by 6 PM!",
    passcodeLabel: 'Organizer passcode (optional)',
    passcodeHint:
      'Extra lock if your admin link is opened on another device. Leave blank for link-only access.',
    passcodePlaceholder: 'At least 4 characters',
    createButton: 'Create Gift Draw',
    creatingButton: 'Creating draw...',
    createErrorFallback: 'Could not create draw. Please try again.',
    howEyebrow: 'How it works',
    howTitle: 'Three quick steps, zero sign-ups.',
    steps: [
      {
        num: '01',
        title: 'Add your people',
        body: 'Enter names along with a WhatsApp phone number or email. Include yourself if you are playing too.',
      },
      {
        num: '02',
        title: 'Send private magic links',
        body: 'Tap once per person to send their secret link in WhatsApp or SMS. The message never contains the drawn name.',
      },
      {
        num: '03',
        title: 'Scratch to unwrap & share wish lists',
        body: 'Everyone scratches off their match card and adds gift ideas—automatically alerting their Secret Santa.',
      },
    ],
    faqEyebrow: 'FAQ',
    faqTitle: 'Common questions',
    faqSubtitle:
      'Everything about privacy, WhatsApp links, wish list notifications, and running your own copy.',
    faqs: [
      {
        q: 'Do participants need to create an account?',
        a: 'No. Neither you nor your group ever creates an account or password. Your organizer page uses a unique private Admin Code (plus an optional passcode), and each participant gets their own unguessable link.',
      },
      {
        q: 'If I send the WhatsApp links myself, will I see who got whom?',
        a: 'Never. The WhatsApp message only includes that person’s personal link—not the name they drew. Even on your organizer dashboard, matches stay hidden by default and you only see whether someone has opened their link or added a wish list.',
      },
      {
        q: 'How does my Secret Santa find out when I submit my wish list?',
        a: 'When someone opens their match, they can turn on free browser push notifications right on the page (no email or app store needed). If an email address was added and the host configured email, we can also send an email alert—all without revealing who their Santa is.',
      },
      {
        q: 'What if someone drops out or accidentally deletes their link?',
        a: 'If someone lost their link, you can simply tap WhatsApp or Copy Link next to their name again—it stays the same until reset. If you need to add or remove someone after drawing, open the Emergency & Reset Controls to reset the draw and generate fresh links.',
      },
      {
        q: 'How long is our draw stored, and can I self-host GiftLoop?',
        a: 'Every draw automatically expires and deletes itself 90 days after your exchange date so personal details don’t linger forever. GiftLoop is also open-source and runs in a single Docker container or on your own free Cloudflare Workers account.',
      },
    ],
    footer:
      'GiftLoop · Free, account-less gift exchange for friends & family · Draws auto-expire 90 days after the exchange date',
  },
  manage: {
    loading: 'Loading draw...',
    expiredTitle: 'This draw has expired',
    notFoundTitle: 'Draw not found',
    createNewLink: 'Create a new draw',
    passcodeSubtitle: 'Passcode protected organizer dashboard',
    passcodeLabel: 'Organizer passcode',
    passcodePlaceholder: 'Enter the passcode you set',
    unlockButton: 'Unlock Dashboard',
    unlockingButton: 'Unlocking...',
    wrongPasscode: 'Incorrect passcode.',
    saveBannerTitle: 'Save your private Admin Link',
    saveBannerHint:
      'No accounts needed—this link or Admin Code is your only key to manage this draw. Keep it private!',
    copyLink: 'Copy Link',
    copiedLink: 'Copied Link',
    copyCode: 'Copy Code',
    copiedCode: 'Copied Code',
    saveToWhatsApp: 'Save to WhatsApp',
    auditPrefix: 'Emergency Reveal Audit:',
    auditBody: 'All matches were revealed by the organizer on',
    statusDraft: 'Draft',
    statusDrawn: 'Names Drawn',
    passcodeLocked: 'Passcode Locked',
    budgetPrefix: 'Budget:',
    exchangePrefix: 'Exchange:',
    expiresPrefix: 'Expires',
    editDetails: 'Edit Details',
    cancel: 'Cancel',
    saveChanges: 'Save Changes',
    saving: 'Saving...',
    detailsUpdated: 'Draw details updated.',
    participantsTitle: 'Participants',
    participantsHint:
      "Include yourself if you're playing—you'll get your own secret link just like everyone else.",
    nameLabel: 'Name *',
    namePlaceholder: 'e.g., Alex',
    phoneLabel: 'WhatsApp / Phone',
    phonePlaceholder: '+1 555 123 4567',
    emailLabel: 'Email (optional)',
    emailPlaceholder: 'alex@example.com',
    addButton: 'Add',
    noParticipantsPrefix: 'No participants yet. Add at least',
    noParticipantsSuffix: 'people to start the draw.',
    readyForShare: 'Ready for WhatsApp / Copy Link',
    readyToDrawTitle: 'Ready to draw names?',
    addMoreOne: 'Add 1 more person to unlock the draw.',
    addMoreMany: 'Add {count} more people to unlock the draw.',
    readyToDrawHint:
      'Everyone gets paired randomly with zero self-matches. Roster locks once drawn.',
    runDrawButton: 'Run the Draw',
    drawingButton: 'Drawing names...',
    drawnSuccess:
      'Names drawn! Share each person’s private link below—matches remain hidden from you.',
    matchesUnwrapped: 'Matches Unwrapped',
    wishlistsReady: 'Wish Lists Ready',
    ofWord: 'of',
    shareTitle: 'Send private invite links',
    shareHint:
      'Each link hides the drawn name until opened—send freely on WhatsApp without spoiling anything.',
    emailEveryone: 'Email Everyone',
    sending: 'Sending...',
    unwrappedBadge: 'Unwrapped',
    pendingBadge: 'Pending',
    wishlistReadyBadge: 'Wish list ready',
    noWishlistBadge: 'No wish list yet',
    noContactSaved: 'No phone or email saved for this participant.',
    phoneShort: 'Phone',
    emailShort: 'Email',
    wishlistLabel: 'Wish List',
    noWishlistItemsYet: 'No wish list items added yet.',
    expandAllWishlists: 'Show All Wish Lists',
    collapseAllWishlists: 'Collapse All',
    emergencyListTitle: 'Emergency Match List (Private!)',
    hideList: 'Hide List',
    buysFor: 'buys for →',
    dangerToggle: 'Emergency & Reset Controls',
    emergencyTitle: 'Emergency Reveal All Matches',
    emergencyDesc:
      'Use only if someone lost access or there is an urgent issue. Records a permanent audit timestamp on this draw.',
    emergencyButton: 'Reveal Matches',
    emergencyModalDesc:
      'This will show you who everyone drew, spoiling the Secret Santa surprise. A permanent audit banner noting the reveal time will appear on this page.',
    emergencyConfirm: 'Reveal All Matches',
    resetTitle: 'Reset & Re-draw',
    resetDesc:
      'Unlocks the roster so you can add or remove people. Clears all current matches and invalidates every previously shared link.',
    resetButton: 'Reset Draw',
    resetModalDesc:
      'This deletes all current assignments, unlocks the participant list, and generates brand-new private links—all old WhatsApp/SMS links will stop working.',
    resetConfirm: 'Reset Draw to Draft',
    resetSuccess:
      'Draw reset to draft. All previous invite links have been invalidated.',
    emailsResult: 'Emails sent: {sent}',
    emailsSkipped: ', skipped (no email): {skipped}',
    emailsFailed: ', failed: {failed}',
    copyPrivateLinkPrompt: 'Copy this private link:',
    copyValuePrompt: 'Copy value:',
    exclusionsTitle: 'Exclusion Rules',
    exclusionsHint:
      'Keep couples, spouses, or siblings from drawing each other.',
    exclusionsPersonALabel: 'Person',
    exclusionsPersonBLabel: 'Cannot draw',
    exclusionsSelectPlaceholder: 'Select participant...',
    exclusionsMutualLabel: 'Both ways (neither can draw the other)',
    exclusionsAddButton: 'Add Rule',
    exclusionsAddingButton: 'Adding...',
    exclusionsEmpty:
      'No exclusion rules yet. Optional—add rules if certain people should not be paired.',
    exclusionsMutualConnector: 'cannot draw each other',
    exclusionsOneWayConnector: 'cannot draw',
    exclusionsRemoveAria: 'Remove exclusion rule between {a} and {b}',
    exclusionsImpossibleError:
      'No valid draw is possible with these exclusion rules. Try removing one or adding more participants.',
    exclusionsActiveSummary: '{count} exclusion rule active',
    exclusionsActiveSummaryPlural: '{count} exclusion rules active',
  },
  share: {
    whatsapp: 'WhatsApp',
    sms: 'SMS',
    copyLink: 'Copy Link',
    copied: 'Copied',
    email: 'Email',
    sending: 'Sending...',
  },
  danger: {
    typePrefix: 'Type',
    typeSuffix: 'to confirm',
    cancel: 'Cancel',
    working: 'Working...',
  },
  participant: {
    loading: 'Opening your invite...',
    expiredTitle: 'This gift exchange has expired',
    notFoundTitle: 'Invite link not found',
    notFoundFallback: 'Ask the organizer to send you a fresh invite link.',
    goHome: 'Go to GiftLoop',
    privateBadge: 'Private page for {name}',
    notDrawnYet:
      "The organizer hasn't drawn names yet. You can already add your wish list below so it's ready when the draw happens!",
    matchWishlistTitle: "{name}'s Wish List",
    hiddenWishlistTitle: 'Secret Match Wish List',
    hiddenWishlistBody:
      'Hidden while privacy mode is on. Tap “Show Name” above to view their wish list.',
    updatedPrefix: 'Updated',
    emptyMatchWishlistBefore: "{name} hasn't added any wish list items yet. Tap",
    emptyMatchWishlistBold: 'Notify Me',
    emptyMatchWishlistAfter: 'below to get pinged the moment they do!',
    openStoreLink: 'Open store link',
    alertsActive: "Alerts active for {name}'s wish list",
    alertsPrompt: 'Get notified when {name} updates their wish list',
    hiddenAlertsActive: 'Alerts active for your secret match',
    hiddenAlertsPrompt: 'Get notified when your match updates their wish list',
    alertsHint: 'Free browser push alert—no account or email needed.',
    turnOffAlerts: 'Turn Off Alerts',
    notifyMe: 'Notify Me',
    updatingAlerts: 'Updating...',
    enablingAlerts: 'Enabling...',
    iosTip:
      'Tip: On iPhone/iPad Safari, tap Share → “Add to Home Screen” to enable push notifications.',
    pushDisabledMsg: 'Wish list push notifications turned off for this device.',
    pushEnabledMsg:
      'Notifications enabled! You’ll be alerted as soon as their wish list updates.',
    myWishlistTitle: 'My Wish List',
    myWishlistHint:
      "Add gift ideas, sizes, or store links—we'll anonymously alert your Secret Santa when you save.",
    savedBeforeDraw:
      'Wish list saved! Your Secret Santa will see it once names are drawn.',
    savedCleared: 'Wish list cleared.',
    savedNotified: 'Wish list saved! Your Secret Santa was notified via {channels}.',
    channelPush: 'push notification',
    channelEmail: 'email',
    channelJoin: ' & ',
    savedCooldown:
      'Wish list updated! (Your Secret Santa was already notified a moment ago.)',
    savedNoAlerts:
      'Wish list saved! Your Secret Santa can view it anytime on their link (they haven’t enabled push/email alerts yet).',
  },
  unwrap: {
    readyBadge: 'Hi {name}, your secret match is ready!',
    whoDidYouGet: 'Who did you get?',
    keepScratching: 'Keep scratching...',
    unwrapping: 'Unwrapping...',
    scratchCanvasText: '✨ Scratch foil to reveal ✨',
    tapToUnwrap: 'Tap to Unwrap Gift',
    unwrappingButton: 'Unwrapping your gift...',
    buyingFor: 'You are buying a gift for',
    showName: 'Show Name',
    hideName: 'Hide Name (Privacy)',
  },
  wishlist: {
    empty:
      "Your wish list is empty. Drop a few ideas below to make your Secret Santa's day!",
    addHeading: 'Add a gift idea',
    itemNameLabel: 'Item name *',
    itemNamePlaceholder: 'e.g., Cozy wool socks or Pour-over coffee dripper',
    priceLabel: 'Price hint',
    pricePlaceholder: 'e.g., ~$25',
    urlLabel: 'Store link (optional)',
    notesLabel: 'Size, color, or notes (optional)',
    notesPlaceholder: 'e.g., Size M, forest green or navy blue',
    addToList: 'Add to List',
    errNoTitle: 'Please enter an item name.',
    errEmptySave: 'Add at least one gift idea before saving your wish list.',
    errBadProto: 'Store link must start with http:// or https://',
    errBadUrl: 'Please enter a valid URL starting with https://',
    errMaxItems: 'You can add up to {max} items.',
    unsavedHint: 'You have unsaved wish list changes.',
    savedHint: 'Only the person who drew your name can see your wish list.',
    saveAndNotify: 'Save',
    saveOnly: 'Save',
    saving: 'Saving...',
    editItem: 'Edit item',
    doneEditing: 'Done',
    cancelEdit: 'Cancel',
  },
  qa: {
    askMatchTitle: 'Ask {name} Anonymously',
    askMatchHiddenTitle: 'Anonymous Q&A',
    askMatchSubtitle:
      'Need a size, color, or clue? Your name stays completely hidden.',
    askMatchHiddenBody:
      'Hidden while privacy mode is on. Tap “Show Name” above to ask or read messages.',
    askMatchEmpty:
      'No questions yet. Ask {name} anything anonymously—like their favorite treat, shoe size, or allergies!',
    askMatchInputLabel: 'Write an anonymous question',
    askMatchPlaceholder: 'e.g., What is your shirt size or favorite snack?',
    askMatchSend: 'Ask',
    askMatchSending: 'Sending...',
    santaSelfLabel: 'You (Anonymous)',
    askSentNotified: 'Question sent anonymously! {name} was alerted via {channels}.',
    askSentNoAlerts:
      'Question sent anonymously! {name} will see it next time they open their private link.',
    fromSantaTitle: 'Questions from My Secret Santa',
    fromSantaSubtitle:
      'Your Secret Santa can ask anonymous questions here—reply without knowing who they are.',
    fromSantaEmpty:
      'No questions from your Secret Santa yet. You can also drop a quick hint below anytime!',
    fromSantaInputLabel: 'Reply to your Secret Santa',
    fromSantaPlaceholder: 'Write a reply or helpful hint...',
    fromSantaSend: 'Send',
    fromSantaSending: 'Sending...',
    santaOtherLabel: 'Secret Santa',
    recipientSelfLabel: 'You',
    replySentNotified: 'Reply sent! Your Secret Santa was alerted via {channels}.',
    replySentNoAlerts:
      'Reply sent! Your Secret Santa will see it next time they check their private link.',
  },
};

export type Translations = typeof en;

const es: Translations = {
  a11y: {
    skipToContent: 'Ir al contenido principal',
    closeModal: 'Cerrar diálogo',
    moveUp: 'Subir artículo',
    moveDown: 'Bajar artículo',
    removeItem: 'Eliminar {name}',
  },
  nav: {
    howItWorks: 'Cómo funciona',
    faq: 'Preguntas',
    organizerDashboard: 'Panel del organizador',
    privateGiftLink: 'Enlace privado',
  },
  home: {
    eyebrow: 'Intercambio de Regalos Gratis',
    titleLead: 'Sortea nombres con amigos y familia,',
    titleHighlight: 'directo en WhatsApp.',
    subtitle:
      'Sin cuentas, sin correos molestos y sin hacer trampa. Ideal para amigos, familia o el trabajo: crea tu sorteo, comparte enlaces privados por WhatsApp y recibe alertas de listas de deseos.',
    resumeTitle: '¿Ya creaste un sorteo?',
    resumeHintPrefix: 'Pega tu Código de Administrador o tu enlace',
    resumeHintSuffix: 'para volver a tu panel.',
    resumePlaceholder: 'Pega el código o enlace...',
    resumeButton: 'Abrir',
    resumeError: 'Pega un Código de Administrador o enlace /manage/... válido.',
    createTitle: 'Crear un nuevo sorteo',
    createSubtitle: 'Ponle nombre a tu intercambio y agrega participantes enseguida.',
    drawNameLabel: 'Nombre del sorteo *',
    drawNamePlaceholder: 'ej., Intercambio Navideño 2026',
    budgetLabel: 'Presupuesto (opcional)',
    budgetPlaceholder: 'ej., $500 MXN o $35 USD',
    eventDateLabel: 'Fecha del intercambio (opcional)',
    notesLabel: 'Mensaje o reglas del grupo (opcional)',
    notesPlaceholder: 'ej., ¡Traer los regalos envueltos a las 7 PM!',
    passcodeLabel: 'Clave de organizador (opcional)',
    passcodeHint:
      'Protección extra si abres tu enlace de administrador en otro dispositivo. Déjalo vacío para entrar solo con el enlace.',
    passcodePlaceholder: 'Mínimo 4 caracteres',
    createButton: 'Crear Sorteo',
    creatingButton: 'Creando sorteo...',
    createErrorFallback: 'No se pudo crear el sorteo. Inténtalo de nuevo.',
    howEyebrow: 'Cómo funciona',
    howTitle: 'Tres pasos rápidos, sin registrarte.',
    steps: [
      {
        num: '01',
        title: 'Agrega a tu grupo',
        body: 'Escribe los nombres con su número de WhatsApp o correo. Inclúyete si tú también participas.',
      },
      {
        num: '02',
        title: 'Envía enlaces mágicos privados',
        body: 'Toca una vez por persona para enviar su enlace secreto por WhatsApp o SMS. El mensaje nunca revela a quién le tocó.',
      },
      {
        num: '03',
        title: 'Raspa, descubre y comparte deseos',
        body: 'Cada persona raspa su tarjeta para ver a quién le regala y guarda su lista de deseos—avisando automáticamente a su Amigo Secreto.',
      },
    ],
    faqEyebrow: 'Preguntas frecuentes',
    faqTitle: 'Dudas comunes',
    faqSubtitle:
      'Todo sobre privacidad, enlaces de WhatsApp, notificaciones de listas de deseos y cómo alojar tu propia copia.',
    faqs: [
      {
        q: '¿Los participantes tienen que crear una cuenta?',
        a: 'No. Ni tú ni tu grupo necesitan registrarse ni crear contraseñas. Tu panel usa un Código de Administrador privado (más una clave opcional) y cada participante recibe su propio enlace único.',
      },
      {
        q: 'Si yo envío los enlaces por WhatsApp, ¿veré a quién le tocó cada persona?',
        a: 'Nunca. El mensaje de WhatsApp solo lleva el enlace personal de esa persona, no el nombre sorteado. Incluso en tu panel de organizador las parejas están ocultas por defecto; solo ves si ya abrieron su enlace o si agregaron su lista de deseos.',
      },
      {
        q: '¿Cómo se entera mi Amigo Secreto cuando subo mi lista de deseos?',
        a: 'Al descubrir a quién le tocó, cada persona puede activar notificaciones gratuitas del navegador ahí mismo (sin correo ni apps extra). Si agregaste correos y el servidor tiene correo configurado, también se envía un aviso por email—sin revelar jamás la identidad de nadie.',
      },
      {
        q: '¿Qué pasa si alguien se sale o borra su enlace por accidente?',
        a: 'Si alguien perdió su enlace, solo vuelve a tocar WhatsApp o Copiar enlace junto a su nombre: sigue siendo el mismo hasta que reinicies el sorteo. Si necesitas agregar o quitar personas después de sortear, usa los Controles de emergencia para reiniciar y generar enlaces nuevos.',
      },
      {
        q: '¿Cuánto tiempo dura el sorteo y puedo alojar GiftLoop yo mismo?',
        a: 'Cada sorteo caduca y se borra automáticamente 90 días después de la fecha del intercambio para proteger sus datos. Además, GiftLoop es de código abierto y corre en un solo contenedor Docker o en tu propia cuenta gratuita de Cloudflare Workers.',
      },
    ],
    footer:
      'GiftLoop · Intercambio de regalos gratis y sin cuentas para amigos y familia · Los sorteos se borran a los 90 días',
  },
  manage: {
    loading: 'Cargando sorteo...',
    expiredTitle: 'Este sorteo ha caducado',
    notFoundTitle: 'Sorteo no encontrado',
    createNewLink: 'Crear un nuevo sorteo',
    passcodeSubtitle: 'Panel de organizador protegido con clave',
    passcodeLabel: 'Clave de organizador',
    passcodePlaceholder: 'Escribe la clave que configuraste',
    unlockButton: 'Desbloquear Panel',
    unlockingButton: 'Desbloqueando...',
    wrongPasscode: 'Clave incorrecta.',
    saveBannerTitle: 'Guarda tu Enlace de Administrador privado',
    saveBannerHint:
      'Como no hay cuentas, este enlace o Código de Administrador es tu única llave para administrar el sorteo. ¡Mantenlo en privado!',
    copyLink: 'Copiar Enlace',
    copiedLink: 'Enlace Copiado',
    copyCode: 'Copiar Código',
    copiedCode: 'Código Copiado',
    saveToWhatsApp: 'Guardar en WhatsApp',
    auditPrefix: 'Registro de revelación de emergencia:',
    auditBody: 'El organizador reveló todas las parejas el',
    statusDraft: 'Borrador',
    statusDrawn: 'Sorteo Listo',
    passcodeLocked: 'Con Clave',
    budgetPrefix: 'Presupuesto:',
    exchangePrefix: 'Intercambio:',
    expiresPrefix: 'Caduca el',
    editDetails: 'Editar Detalles',
    cancel: 'Cancelar',
    saveChanges: 'Guardar Cambios',
    saving: 'Guardando...',
    detailsUpdated: 'Detalles del sorteo actualizados.',
    participantsTitle: 'Participantes',
    participantsHint:
      'Inclúyete si también participas: recibirás tu propio enlace secreto igual que los demás.',
    nameLabel: 'Nombre *',
    namePlaceholder: 'ej., Sofía',
    phoneLabel: 'WhatsApp / Teléfono',
    phonePlaceholder: '+52 55 1234 5678',
    emailLabel: 'Correo (opcional)',
    emailPlaceholder: 'sofia@ejemplo.com',
    addButton: 'Agregar',
    noParticipantsPrefix: 'Aún no hay participantes. Agrega al menos',
    noParticipantsSuffix: 'personas para iniciar el sorteo.',
    readyForShare: 'Listo para WhatsApp / Copiar enlace',
    readyToDrawTitle: '¿Todo listo para sortear?',
    addMoreOne: 'Agrega 1 persona más para poder sortear.',
    addMoreMany: 'Agrega {count} personas más para poder sortear.',
    readyToDrawHint:
      'Todos quedarán emparejados al azar sin que nadie se saque a sí mismo. La lista se bloqueará al sortear.',
    runDrawButton: 'Realizar Sorteo',
    drawingButton: 'Sorteando nombres...',
    drawnSuccess:
      '¡Sorteo listo! Comparte el enlace privado de cada persona abajo—las parejas siguen ocultas para ti.',
    matchesUnwrapped: 'Tarjetas Abiertas',
    wishlistsReady: 'Listas de Deseos',
    ofWord: 'de',
    shareTitle: 'Enviar enlaces privados',
    shareHint:
      'Cada enlace mantiene el nombre oculto hasta abrirse—puedes enviarlos por WhatsApp sin arruinar la sorpresa.',
    emailEveryone: 'Enviar a Todos por Correo',
    sending: 'Enviando...',
    unwrappedBadge: 'Abierto',
    pendingBadge: 'Pendiente',
    wishlistReadyBadge: 'Lista de deseos lista',
    noWishlistBadge: 'Sin lista de deseos',
    noContactSaved: 'No hay teléfono ni correo guardado para este participante.',
    phoneShort: 'Teléfono',
    emailShort: 'Correo',
    wishlistLabel: 'Lista de deseos',
    noWishlistItemsYet: 'Aún no ha agregado artículos a su lista.',
    expandAllWishlists: 'Ver Todas las Listas',
    collapseAllWishlists: 'Contraer Todo',
    emergencyListTitle: 'Lista de Emergencia (¡Privada!)',
    hideList: 'Ocultar Lista',
    buysFor: 'le regala a →',
    dangerToggle: 'Controles de Emergencia y Reinicio',
    emergencyTitle: 'Revelación de Emergencia',
    emergencyDesc:
      'Úsalo solo si alguien perdió acceso o hay una urgencia. Deja un aviso permanente con la fecha en esta página.',
    emergencyButton: 'Revelar Parejas',
    emergencyModalDesc:
      'Esto te mostrará a quién le tocó cada persona, rompiendo el secreto del sorteo. Aparecerá un registro permanente en esta página.',
    emergencyConfirm: 'Revelar Todas las Parejas',
    resetTitle: 'Reiniciar y Volver a Sortear',
    resetDesc:
      'Desbloquea la lista para agregar o quitar personas. Borra los resultados actuales e invalida todos los enlaces enviados.',
    resetButton: 'Reiniciar Sorteo',
    resetModalDesc:
      'Esto borrará todas las asignaciones actuales, desbloqueará la lista de participantes y generará enlaces nuevos—los enlaces anteriores dejarán de funcionar.',
    resetConfirm: 'Reiniciar a Borrador',
    resetSuccess:
      'Sorteo reiniciado a borrador. Todos los enlaces anteriores han sido invalidados.',
    emailsResult: 'Correos enviados: {sent}',
    emailsSkipped: ', omitidos (sin correo): {skipped}',
    emailsFailed: ', fallidos: {failed}',
    copyPrivateLinkPrompt: 'Copia este enlace privado:',
    copyValuePrompt: 'Copia este valor:',
    exclusionsTitle: 'Reglas de Exclusión',
    exclusionsHint:
      'Evita que parejas, esposos o hermanos se saquen entre sí.',
    exclusionsPersonALabel: 'Persona',
    exclusionsPersonBLabel: 'No puede sacar a',
    exclusionsSelectPlaceholder: 'Selecciona participante...',
    exclusionsMutualLabel: 'En ambos sentidos (ninguno puede sacar al otro)',
    exclusionsAddButton: 'Agregar Regla',
    exclusionsAddingButton: 'Agregando...',
    exclusionsEmpty:
      'Sin reglas de exclusión todavía. Es opcional—agrega reglas si ciertas personas no deben emparejarse.',
    exclusionsMutualConnector: 'no pueden sacarse entre sí',
    exclusionsOneWayConnector: 'no puede sacar a',
    exclusionsRemoveAria: 'Eliminar regla de exclusión entre {a} y {b}',
    exclusionsImpossibleError:
      'No existe un sorteo válido con estas reglas de exclusión. Quita alguna regla o agrega más participantes.',
    exclusionsActiveSummary: '{count} regla de exclusión aplicada',
    exclusionsActiveSummaryPlural: '{count} reglas de exclusión aplicadas',
  },
  share: {
    whatsapp: 'WhatsApp',
    sms: 'SMS',
    copyLink: 'Copiar Enlace',
    copied: 'Copiado',
    email: 'Correo',
    sending: 'Enviando...',
  },
  danger: {
    typePrefix: 'Escribe',
    typeSuffix: 'para confirmar',
    cancel: 'Cancelar',
    working: 'Procesando...',
  },
  participant: {
    loading: 'Abriendo tu invitación...',
    expiredTitle: 'Este intercambio ha caducado',
    notFoundTitle: 'Enlace no encontrado',
    notFoundFallback: 'Pídele al organizador que te envíe un enlace nuevo.',
    goHome: 'Ir a GiftLoop',
    privateBadge: 'Página privada para {name}',
    notDrawnYet:
      'El organizador todavía no realiza el sorteo. ¡Ya puedes agregar tu lista de deseos abajo para que esté lista!',
    matchWishlistTitle: 'Lista de deseos de {name}',
    hiddenWishlistTitle: 'Lista de deseos secreta',
    hiddenWishlistBody:
      'Oculta mientras el modo privacidad está activo. Toca “Mostrar Nombre” arriba para ver su lista.',
    updatedPrefix: 'Actualizada',
    emptyMatchWishlistBefore: '{name} aún no ha agregado deseos. Toca',
    emptyMatchWishlistBold: 'Avisarme',
    emptyMatchWishlistAfter: 'abajo para recibir una alerta en cuanto la suba.',
    openStoreLink: 'Ver enlace de tienda',
    alertsActive: 'Alertas activas para la lista de {name}',
    alertsPrompt: 'Recibe un aviso cuando {name} actualice su lista de deseos',
    hiddenAlertsActive: 'Alertas activas para tu persona secreta',
    hiddenAlertsPrompt:
      'Recibe un aviso cuando tu persona secreta actualice su lista',
    alertsHint: 'Notificación gratuita del navegador—sin cuentas ni correo.',
    turnOffAlerts: 'Desactivar Alertas',
    notifyMe: 'Avisarme',
    updatingAlerts: 'Actualizando...',
    enablingAlerts: 'Activando...',
    iosTip:
      'Tip: En Safari de iPhone/iPad, toca Compartir → “Agregar a inicio” para activar las notificaciones.',
    pushDisabledMsg: 'Notificaciones desactivadas en este dispositivo.',
    pushEnabledMsg:
      '¡Alertas activadas! Te avisaremos en cuanto actualice su lista de deseos.',
    myWishlistTitle: 'Mi Lista de Deseos',
    myWishlistHint:
      'Agrega ideas de regalo, tallas o enlaces de tienda—avisaremos de forma anónima a tu Amigo Secreto al guardar.',
    savedBeforeDraw:
      '¡Lista guardada! Tu Amigo Secreto la verá en cuanto se realice el sorteo.',
    savedCleared: 'Lista de deseos vaciada.',
    savedNotified: '¡Lista guardada! Avisamos a tu Amigo Secreto por {channels}.',
    channelPush: 'notificación push',
    channelEmail: 'correo',
    channelJoin: ' y ',
    savedCooldown:
      '¡Lista actualizada! (Ya habíamos avisado a tu Amigo Secreto hace un momento.)',
    savedNoAlerts:
      '¡Lista guardada! Tu Amigo Secreto podrá verla en su enlace cuando entre (aún no activa alertas push o correo).',
  },
  unwrap: {
    readyBadge: '¡Hola {name}, tu persona secreta está lista!',
    whoDidYouGet: '¿Quién te tocó?',
    keepScratching: 'Sigue raspando...',
    unwrapping: 'Abriendo...',
    scratchCanvasText: '✨ Raspa aquí para descubrir ✨',
    tapToUnwrap: 'Tocar para Abrir Regalo',
    unwrappingButton: 'Abriendo tu regalo...',
    buyingFor: 'Le vas a regalar a',
    showName: 'Mostrar Nombre',
    hideName: 'Ocultar Nombre (Privacidad)',
  },
  wishlist: {
    empty:
      'Tu lista de deseos está vacía. ¡Agrega algunas ideas abajo para ayudar a tu Amigo Secreto!',
    addHeading: 'Agregar una idea de regalo',
    itemNameLabel: 'Nombre del regalo *',
    itemNamePlaceholder: 'ej., Calcetines calientitos o Cafetera francesa',
    priceLabel: 'Precio aprox.',
    pricePlaceholder: 'ej., ~$350',
    urlLabel: 'Enlace de tienda (opcional)',
    notesLabel: 'Talla, color o notas (opcional)',
    notesPlaceholder: 'ej., Talla M, color verde bosque o azul marino',
    addToList: 'Agregar a la Lista',
    errNoTitle: 'Escribe el nombre del regalo.',
    errEmptySave: 'Agrega al menos una idea de regalo antes de guardar tu lista.',
    errBadProto: 'El enlace debe empezar con http:// o https://',
    errBadUrl: 'Escribe una URL válida que empiece con https://',
    errMaxItems: 'Puedes agregar hasta {max} artículos.',
    unsavedHint: 'Tienes cambios sin guardar en tu lista.',
    savedHint: 'Solo la persona a la que le tocaste podrá ver tu lista de deseos.',
    saveAndNotify: 'Guardar',
    saveOnly: 'Guardar',
    saving: 'Guardando...',
    editItem: 'Editar artículo',
    doneEditing: 'Listo',
    cancelEdit: 'Cancelar',
  },
  qa: {
    askMatchTitle: 'Pregúntale a {name} de forma anónima',
    askMatchHiddenTitle: 'Preguntas Anónimas',
    askMatchSubtitle:
      '¿Necesitas una talla, color o pista? Tu identidad siempre permanece oculta.',
    askMatchHiddenBody:
      'Oculto mientras el modo privacidad está activo. Toca “Mostrar Nombre” arriba para leer o preguntar.',
    askMatchEmpty:
      'Aún no hay preguntas. Pregúntale a {name} lo que necesites sin revelar quién eres—como su talla, color favorito o alergias.',
    askMatchInputLabel: 'Escribe una pregunta anónima',
    askMatchPlaceholder: 'ej., ¿Cuál es tu talla o dulce favorito?',
    askMatchSend: 'Preguntar',
    askMatchSending: 'Enviando...',
    santaSelfLabel: 'Tú (Anónimo)',
    askSentNotified: '¡Pregunta enviada en secreto! Avisamos a {name} por {channels}.',
    askSentNoAlerts:
      '¡Pregunta enviada en secreto! {name} la verá cuando abra su enlace privado.',
    fromSantaTitle: 'Preguntas de mi Amigo Secreto',
    fromSantaSubtitle:
      'Tu Amigo Secreto puede hacerte preguntas anónimas aquí—responde sin saber quién es.',
    fromSantaEmpty:
      'Aún no tienes preguntas de tu Amigo Secreto. ¡También puedes dejarle una pista rápida abajo!',
    fromSantaInputLabel: 'Responde a tu Amigo Secreto',
    fromSantaPlaceholder: 'Escribe una respuesta o pista útil...',
    fromSantaSend: 'Enviar',
    fromSantaSending: 'Enviando...',
    santaOtherLabel: 'Amigo Secreto',
    recipientSelfLabel: 'Tú',
    replySentNotified: '¡Respuesta enviada! Avisamos a tu Amigo Secreto por {channels}.',
    replySentNoAlerts:
      '¡Respuesta enviada! Tu Amigo Secreto la verá cuando abra su enlace privado.',
  },
};

const DICTIONARIES: Record<SupportedLocale, Translations> = { en, es };

function detectInitialLocale(): SupportedLocale {
  if (typeof window === 'undefined') return 'en';
  try {
    const saved = window.localStorage.getItem(STORAGE_KEY);
    if (saved === 'en' || saved === 'es') return saved;
  } catch {
    // Ignore storage errors
  }
  return navigator.language.toLowerCase().startsWith('es') ? 'es' : 'en';
}

interface I18nContextValue {
  locale: SupportedLocale;
  setLocale: (next: SupportedLocale) => void;
  t: Translations;
}

const I18nContext = createContext<I18nContextValue | null>(null);

export function I18nProvider({ children }: { children: ReactNode }) {
  const [locale, setLocaleState] = useState<SupportedLocale>(detectInitialLocale);

  useEffect(() => {
    document.documentElement.lang = locale;
  }, [locale]);

  const setLocale = useCallback((next: SupportedLocale) => {
    setLocaleState(next);
    try {
      window.localStorage.setItem(STORAGE_KEY, next);
    } catch {
      // Ignore storage errors
    }
  }, []);

  const value = useMemo<I18nContextValue>(
    () => ({
      locale,
      setLocale,
      t: DICTIONARIES[locale],
    }),
    [locale, setLocale],
  );

  return <I18nContext.Provider value={value}>{children}</I18nContext.Provider>;
}

export function useI18n(): I18nContextValue {
  const ctx = useContext(I18nContext);
  if (!ctx) {
    throw new Error('useI18n must be used within I18nProvider');
  }
  return ctx;
}

export function formatTemplate(
  template: string,
  vars: Record<string, string | number>,
): string {
  return template.replace(/\{(\w+)\}/g, (_, key: string) =>
    vars[key] !== undefined ? String(vars[key]) : `{${key}}`,
  );
}
