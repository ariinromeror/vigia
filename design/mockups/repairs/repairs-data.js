// Reparador sample data (es / en): same story as every mockup (today 10:45, nube's memory is high,
// fotos restarted at 03:12, copias is stopped on purpose). Mockup only.
// proposals: [title, icon, app and problem, why, estimate or '', expires]
// todo: [problem, app and since, status (todo|doing), Claude's last note or '']
// history: [what failed, what was done, when, result (fixed|back|failed|watching), reason or '']
window.REPAIRS_DATA = {
  es: {
    score: { found: '7', fixed: '4', avg: ['2', 'h', '10', 'min'] },
    proposals: [
      ['Reiniciar nube', 'i-refresh', 'Memoria alta en nube',
        'La memoria de nube lleva 3 horas por encima del 90 %. Es la segunda vez este mes y la primera vez se arregló con un reinicio. Reiniciar la libera sin borrar nada. Si vuelve a subir, conviene mirar las vistas previas de las fotos nuevas.',
        '', 'Caduca en 23 h'],
      ['Liberar espacio', 'i-archive', 'Disco al 82 %',
        'El disco está al 82 % y sube un 1 % cada día. Hay imágenes de Docker viejas que ninguna app usa. Solo se borran imágenes, nunca copias ni datos, y se guarda la versión instalada y la anterior.',
        'Liberaría hasta 6,8 GB (41 imágenes)', 'Caduca en 20 h']
    ],
    todo: [
      ['Memoria alta en nube', 'nube · desde hace 3 h', 'doing', 'Claude: mirando los registros de las 09:58.'],
      ['Error al subir fotos grandes', 'fotos · desde ayer', 'todo', ''],
      ['Muchas conexiones fallidas', 'web · desde hace 2 días', 'todo', '']
    ],
    history: [
      ['Nube no respondía', 'Reinicio de nube', 'ayer 22:14', 'watching', 'Quedan 6 días'],
      ['La copia de la noche falló', 'Copia repetida', '19 dic. 07:40', 'fixed', ''],
      ['Disco al 78 %', 'Espacio liberado: 5,1 GB', '17 dic. 18:02', 'back', 'Volvió el 20 dic.'],
      ['Web caída', 'Resumen de Claude: certificado vencido', '15 dic. 11:30', 'failed', 'no arrancó'],
      ['Fotos se quedó sin memoria', 'Reinicio de fotos', '12 dic. 03:20', 'fixed', '']
    ]
  },
  en: {
    score: { found: '7', fixed: '4', avg: ['2', 'h', '10', 'min'] },
    proposals: [
      ['Restart cloud', 'i-refresh', 'High memory on cloud',
        'Cloud has been above 90 % memory for 3 hours. It is the second time this month and the first time a restart fixed it. Restarting frees the memory without deleting anything. If it climbs again, look at the previews of the new photos.',
        '', 'Expires in 23 h'],
      ['Free up space', 'i-archive', 'Disk at 82 %',
        'The disk is at 82 % and grows 1 % a day. There are old Docker images no app uses. Only images are deleted, never backups or data, and the installed version and the previous one are kept.',
        'Would free up to 6.8 GB (41 images)', 'Expires in 20 h']
    ],
    todo: [
      ['High memory on cloud', 'cloud · for 3 h', 'doing', 'Claude: looking at the 09:58 logs.'],
      ['Error uploading large photos', 'photos · since yesterday', 'todo', ''],
      ['Many failed connections', 'web · for 2 days', 'todo', '']
    ],
    history: [
      ['Cloud was not answering', 'Cloud restart', 'yesterday 22:14', 'watching', '6 days left'],
      ['Last night’s backup failed', 'Backup repeated', '19 Dec 07:40', 'fixed', ''],
      ['Disk at 78 %', 'Space freed: 5.1 GB', '17 Dec 18:02', 'back', 'Came back on 20 Dec'],
      ['Website down', 'Claude summary: expired certificate', '15 Dec 11:30', 'failed', 'did not start'],
      ['Photos ran out of memory', 'Photos restart', '12 Dec 03:20', 'fixed', '']
    ]
  }
};
