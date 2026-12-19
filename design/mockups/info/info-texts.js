// Info page texts (es / en). Same words as the buttons they name (add web, search, restart, stop, open).
window.INFO_TEXTS = {
  es: {
    title: 'Info', subtitle: 'Para qué sirve cada pantalla y cada app, en pocas palabras.',
    indexLabel: 'Temas de Info', screens: 'Pantallas', apps: 'Apps', back: 'Volver al índice',
    pick: 'Elige un tema', pickText: 'Pulsa una pantalla o una app del índice y te la explicamos aquí.',
    noDataTitle: 'Aún no hay datos de las apps',
    noDataText: 'Aparecerán aquí en cuanto el servidor mande su primer informe.',
    about: 'Para qué sirve', sees: 'Qué ves', touch: 'Qué puedes tocar', steps: 'Paso a paso', example: 'Un ejemplo',
    box: 'Caja', kind: 'Tipo', real: 'Real', restart: 'Cómo reiniciarla', open: 'Abrir nube',
    screenNames: { home: 'Inicio', server: 'Servidor', apps: 'Apps', problems: 'Problemas', timeline: 'Línea de tiempo',
      alerts: 'Alertas y reglas', backups: 'Copias', audit: 'Auditoría', settings: 'Ajustes' },
    appsScreen: {
      about: 'Aquí están todos los programas que corren en tu servidor y si van bien.',
      sees: 'Una caja por grupo. Cada fila es una app, con su estado y la memoria que usa.',
      touch: [['Añadir web', 'Vigila una web que está fuera de tu servidor.'],
        ['Buscar', 'Escribe un nombre y la lista se acorta sola.'],
        ['Una fila', 'Entra en la app para ver sus registros y reiniciarla.']],
      steps: ['Pulsa «Añadir web».', 'Escribe su nombre y su dirección.', 'Pulsa «Guardar web».'],
      example: 'Si «Nube» sale en naranja, entra en ella: verás qué le pasa y podrás reiniciarla.'
    },
    nube: { about: 'Guarda tus archivos y tus fotos en casa, sin depender de nadie.',
      steps: ['Abre Apps y entra en Nube.', 'Pulsa «Reiniciar».', 'Escribe el código de 6 cifras de tu móvil.', 'Espera un minuto: el estado vuelve a «Funciona».'] },
    appList: [['Nube', 'Guarda tus archivos y tus fotos.'], ['Blog', 'Tu web de artículos.'],
      ['Caddy', 'Abre la puerta de internet hacia tus apps.'], ['Vigía API', 'El cerebro del panel.'],
      ['Vigía DB', 'La memoria del panel: guarda todo lo que ve.'], ['copias', 'Hace la copia de seguridad cada noche.']]
  },
  en: {
    title: 'Info', subtitle: 'What each screen and each app is for, in a few words.',
    indexLabel: 'Info topics', screens: 'Screens', apps: 'Apps', back: 'Back to the index',
    pick: 'Pick a topic', pickText: 'Choose a screen or an app from the index and we explain it here.',
    noDataTitle: 'No app data yet',
    noDataText: 'It will show up here as soon as the server sends its first report.',
    about: 'What it is for', sees: 'What you see', touch: 'What you can tap', steps: 'Step by step', example: 'An example',
    box: 'Box', kind: 'Type', real: 'Real', restart: 'How to restart it', open: 'Open cloud',
    screenNames: { home: 'Home', server: 'Server', apps: 'Apps', problems: 'Problems', timeline: 'Timeline',
      alerts: 'Alerts and rules', backups: 'Backups', audit: 'Audit', settings: 'Settings' },
    appsScreen: {
      about: 'Every program running on your server is here, with how it is doing.',
      sees: 'One box per group. Each row is an app, with its status and the memory it uses.',
      touch: [['Add web', 'Watch a website that lives outside your server.'],
        ['Search', 'Type a name and the list shortens by itself.'],
        ['A row', 'Opens the app to see its logs and restart it.']],
      steps: ['Tap “Add web”.', 'Type its name and its address.', 'Tap “Save web”.'],
      example: 'If “Nube” shows in orange, open it: you will see what is wrong and you can restart it.'
    },
    nube: { about: 'Keeps your files and photos at home, without depending on anyone.',
      steps: ['Open Apps and go into Nube.', 'Tap “Restart”.', 'Type the 6-digit code from your phone.', 'Wait a minute: the status goes back to “Running”.'] },
    appList: [['Nube', 'Keeps your files and photos.'], ['Blog', 'Your articles website.'],
      ['Caddy', 'Opens the door from the internet to your apps.'], ['Vigía API', 'The brain of the panel.'],
      ['Vigía DB', 'The panel memory: stores everything it sees.'], ['copias', 'Makes the backup every night.']]
  }
};
