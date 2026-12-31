# Esencial 3.0 — Independiente

Versión propia, sin ChatGPT, Claude, servidor de pago, claves ni modelos de IA. Aplicación web instalable (PWA), con la estética azul y blanca de Esencial 2.0, más el robot de selección y la auditoría inspirados en la versión de Claude.

## Activación gratuita (una vez)

1. Crea una cuenta personal gratuita en https://github.com (si no tienes una). Evita usar una cuenta de trabajo.
2. Crea un repositorio **público** llamado `esencial`, con rama `main`. El código y las noticias estarán visibles públicamente; las preferencias, guardadas y recordatorios viven únicamente en cada navegador. No subas claves, información personal ni archivos ajenos.
3. Descomprime este ZIP. Sube el contenido de la carpeta al raíz del repositorio: los archivos HTML, JS y CSS y las carpetas `data`, `robot` y `.github`. Es indispensable incluir `.github/workflows/edicion.yml`, que es una carpeta oculta en algunos computadores. Puedes usar GitHub Desktop o subir los archivos al repositorio con la interfaz web; asegúrate de que no queden dentro de una segunda carpeta.
4. En **Settings > Pages**, elige **GitHub Actions** como Source.
5. En **Actions**, selecciona «Edición diaria de Esencial», pulsa **Run workflow** y elige la rama main. Si no aparece, verifica que el YAML esté en `.github/workflows/` de la rama main. Si la ejecución inicial por push falló antes de activar Pages, vuelve a ejecutarla manualmente.
6. Espera a que el flujo termine. En el resultado de deploy y en Settings > Pages verás la URL real, normalmente `https://TU-USUARIO.github.io/esencial/`. Ábrela desde Safari y agrégala a Inicio para instalar Esencial con su icono.

Las tareas están programadas a las 06:23 y 07:53, hora chilena (el segundo intento es de respaldo). GitHub puede retrasar o saltarse tareas programadas. Si ya hay una edición automática del día, el robot no la reconstruye. GitHub Pages permite alojar proyectos públicos gratuitamente y los runners estándar de Actions no tienen costo en repositorios públicos; no se usan runners de pago. Las condiciones del proveedor pueden cambiar. Las tareas de repositorios públicos se pueden desactivar tras 60 días sin actividad.

Documentación oficial:
- https://docs.github.com/en/get-started/learning-about-github/githubs-plans
- https://docs.github.com/en/billing/concepts/product-billing/github-actions
- https://docs.github.com/en/actions/reference/workflows-and-actions/events-that-trigger-workflows

## Qué conserva y qué cambia

- Diseño y navegación originales; modo oscuro, historial, fuentes, filtros, noticias guardadas, progreso, perspectiva y lectura offline.
- Cuatro ediciones iniciales importadas del proyecto Esencial (20 historias del 30 de diciembre de 2026 y otras 44 en el historial). No se presentan como noticias nuevas posteriores a esa fecha.
- Una edición automática de hasta 7 historias y hasta 8 de reserva separadas. Los criterios de relevancia son reglas explícitas, no inteligencia artificial. En Método se puede revisar qué titulares entraron, cuáles quedaron fuera y el estado de los feeds.
- El robot lee RSS/Atom; enlaza a los artículos y muestra un extracto breve cuando existe. Los textos de contexto editorial de las ediciones importadas no se regeneran. En las futuras ediciones, el campo de relevancia explica las reglas aplicadas y sugiere preguntas de seguimiento. No equivale a un fact-check periodístico.
- «¿Todavía importa?» permite programar una revisión en 7, 30 o 90 días; aparece al volver a abrir la app. No hay notificaciones push ni cuenta.
- Las preferencias y guardadas de la antigua dirección no migran automáticamente porque los navegadores separan los datos por sitio.

## Probar localmente (sin publicar)

Requiere Node.js 22+ y Python 3. Desde esta carpeta:

    node robot/prueba.mjs
    node robot/prueba-integracion.mjs
    python3 -m http.server 8000

Abre http://localhost:8000. Verás la última edición importada. Para probar una edición nueva con conectividad a los medios:

    node robot/actualizar.mjs --forzar

Las pruebas locales usan datos controlados y no prueban la disponibilidad externa de los diez feeds. Si menos de 3 medios responden con contenido actual, o no pasan 3 historias, el robot se detiene y conserva la edición existente. GitHub Actions publica el sitio con la edición anterior y señala el fallo. Comprueba la primera ejecución real en Actions.

## Mantenimiento

`robot/fuentes.json` contiene las fuentes. `robot/filtro.mjs` agrupa y puntúa los titulares. `robot/actualizar.mjs` prepara la edición y guarda el historial, con hasta 90 fechas. `data/edition.json` contiene los datos publicados. `robot/estado.json` es la memoria de deduplicación. Los artículos originales requieren conexión y pueden tener sus propios límites de acceso. Comprueba condiciones de RSS, uso de contenidos y licencias de las fuentes antes de una explotación comercial.
