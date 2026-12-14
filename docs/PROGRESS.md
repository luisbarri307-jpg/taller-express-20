# Registro de progreso

Por cada tarea registrar: fecha, fase, objetivo, archivos modificados, migraciones, pruebas y resultados, decisiones, bloqueos, siguiente tarea.

---

## 2026-11-30 · F0 Auditoría
- **Objetivo**: inventario de stack, rutas, tablas, roles, pruebas y brechas frente al plan maestro.
- **Resultado**: `docs/AUDITORIA-F0.md`. Se copiaron al repositorio `CLAUDE.md` y `docs/01_PRD.md` a `docs/06_TESTS.md` desde el paquete maestro, sin sobrescribir documentos existentes.
- **Pruebas iniciales**: `npm test` 67/67 aprobadas; `tsc --noEmit` sin errores.
- **Bloqueos**: ninguno para F1a. F1b necesita autorización para crear almacenamiento privado en Supabase y aplicar migraciones.

## 2026-11-30 · F1a Inicio Express 3D y selección visual de servicios
- **Objetivo**: prioridades 1 y 2 del plan — automóvil 3D interactivo con despiece en el inicio y selección visual de servicios enlazada con la solicitud existente.
- **Qué hace**
  - Sección `#explorar` después del hero, con acceso desde el hero y el menú.
  - Giro 360°, zoom, rotación automática lenta que se detiene al interactuar (desactivada con movimiento reducido), teclado (flechas, Inicio).
  - Diez sistemas: motor, frenos, suspensión, neumáticos, electricidad, carrocería, pintura, transmisión, climatización, mantenimiento. Hotspots proyectados sobre el modelo; se atenúan cuando quedan detrás del auto.
  - Despiece reversible y escalonado: cofre, motor, puertas, techo, cajuela, parabrisas, ruedas y ejes. Al retirar las ruedas quedan a la vista discos y balatas.
  - Cámara contextual hacia el sistema elegido; resaltado naranja de las piezas seleccionadas y enfocadas; vista de rayos X; cuatro colores de vista.
  - Lista 2D accesible con las mismas opciones (funciona sin WebGL). Con ahorro de datos el modelo espera a que la persona lo pida.
  - Selección múltiple persistente en este navegador (`taller-express:service-selection`, solo ids del catálogo público). Al iniciar sesión, el formulario de solicitud muestra la selección, sugiere un servicio válido del catálogo del servidor y precarga la descripción editable. La selección se vacía cuando la solicitud se guarda.
  - Honestidad: suspensión, transmisión y climatización se rotulan como «zona de referencia» porque el modelo no detalla esas piezas. El visor indica que es un modelo de referencia con licencia y que no es un diagnóstico.
- **Archivos nuevos**: `src/service-explorer.mjs` (dominio puro), `src/service-selection.ts` (persistencia), `src/ExpressStage.tsx` (escena, carga diferida, fragmento de 9.6 KB), `src/express-explorer.tsx`, `src/express-explorer.css`, `tests/service-explorer.test.mjs`, `.claude/launch.json` (servidor de desarrollo para la vista previa).
- **Archivos modificados**: `src/main.tsx` (sección en el inicio, botón del hero, enlace del menú, banner y valores iniciales del formulario de solicitud).
- **Migraciones**: ninguna. Sin cambios en API ni base de datos; el servidor sigue validando servicio y descripción con `validateRequest`.
- **Pruebas**
  - 10 pruebas nuevas: catálogo completo, sistemas aproximados, alternar/normalizar selección, almacenamiento dañado, servicio sugerido dentro del catálogo del servidor, borrador que pasa `validateRequest`, despiece reversible y acotado, piezas existentes en el GLB real, escalonado.
  - `npm run check`: 77/77 pruebas, TypeScript y compilación correctos. Advertencia previa de fragmento grande de `three` (sin cambios).
  - Navegador integrado (servidor local, 1440×900 y 375×812): carga del modelo, hotspots proyectados, enfoque de sistema, agregar/quitar con persistencia, CTA hacia `#acceso/cliente`, despiece con frenos resaltados, rayos X y color, sin desbordamiento horizontal en móvil, sin errores de consola.
- **Limitaciones reales**
  - No se probó el formulario de solicitud con sesión iniciada: la copia de trabajo no tiene variables de Supabase y no se usaron cuentas reales. Está cubierto por TypeScript y por la prueba de validación del borrador.
  - La pestaña del navegador estuvo parcialmente oculta durante las pruebas; las animaciones se verificaron visualmente en capturas, no se midieron FPS ni memoria.
  - La lista 2D es la alternativa accesible; los hotspots del lienzo no son navegables por teclado a propósito, para no duplicar controles.
- **Siguiente tarea**: F1b — evidencias múltiples privadas por solicitud (requiere autorización para crear almacenamiento privado y aplicar la migración `service_media`).

## 2026-11-30 · Publicación de F1a y corrección de CSP
- **Publicación**: PR #1 fusionado en `main` (`49e28f2`); producción en https://taller-express-20.vercel.app/ sirve el Inicio Express 3D (HTTP 200 en inicio, modelo y `/api/session`).
- **Fallo encontrado en producción**: la CSP de `vercel.json` (`connect-src 'self'`) bloqueaba las texturas incrustadas del GLB, que el cargador lee mediante URLs `blob:` con `fetch`. El modelo cargaba sin texturas y la consola mostraba errores. No se veía en local porque `server.mjs` no envía CSP. Afectaba también al visor del portal, que usa el mismo modelo.
- **Corrección**: `connect-src 'self' blob:`. Las URL `blob:` solo pueden crearlas scripts del propio sitio, que ya están limitados a `'self'`; no se abre conexión a otros orígenes.
- **Pendiente**: que el servidor local envíe la misma CSP que producción para detectar estos fallos antes de publicar.

## 2026-11-30 · Optimización de los modelos 3D (inicio y registro)
- **Objetivo**: reducir descarga y carga de GPU del modelo del inicio/portal y del Challenger del registro de vehículos, sin perder piezas ni calidad visible.
- **Cambios**
  - `deportivo-interactivo-v2.glb`: 123,151 → 74,725 triángulos; 1.93 → 1.38 MB; por red (Brotli de Vercel, medido en la vista previa) 1.40 → 0.99 MB (−29 %).
  - `challenger-v2.glb`: 99,074 → 46,637 triángulos; 1.29 → 0.75 MB; por red 1.06 → 0.62 MB (−42 %).
  - Simplificación por pieza (`tools/optimize-model.mjs` + reglas `tools/model-*.json`): más fuerte en limpiaparabrisas, rines, frenos, interior oculto del Challenger y ruedas; suave en carrocería. Texturas WebP hasta 512, Meshopt de nivel alto. El script se niega a escribir si cambia la jerarquía, un nombre o un pivote.
  - Nombres versionados (`-v2`) en `src/models.mjs` y caché inmutable de un año para `/models/*.glb` en `vercel.json` (todos los modelos usados llevan sufijo `-vN`; lo exige una prueba) (antes se revalidaba en cada visita).
  - Atribuciones CC BY 4.0 conservadas dentro de los GLB y actualizadas en `public/models/LICENCIA.md` y `CHALLENGER-LICENSE.md`.
- **Pruebas**: `npm run check` 78/78 (nueva: modelos versionados, bajo presupuesto de peso, con atribución y con las puertas del portal). Comparación visual lado a lado en el navegador del modelo anterior y el nuevo: inicio (vista general, despiece, enfoque de neumáticos) y Challenger con el visor del portal; sin diferencias apreciables. La placa decorativa del Challenger pierde algo de nitidez al reducir su textura.
- **Pendiente**: `deportivo.glb` (11.8 MB) y `deportivo-optimized.glb` no los usa la app pero se publican; se conservan como fuente hasta que se decida retirarlos.

## 2026-11-30 · Corrección: la página se congelaba al abrir el visor 3D
- **Síntoma reportado**: en Chrome con gráfica integrada (AMD, Direct3D 11) y ventana grande, «La página no responde» al llegar al Inicio Express 3D.
- **Diagnóstico medido** (retraso de un temporizador de 100 ms a 1536×864): la página quedaba bloqueada **6.9 s** justo después de mostrar el auto. Un cuadro aislado cuesta 2–12 ms en la GPU; lo que congelaba era el dibujo continuo del giro automático (~50 ms por cuadro con toda la interfaz encima), sumado a la preparación de ~13 variantes de sombreadores físicos que Direct3D traduce de forma síncrona.
- **Cambios** (`src/render-budget.ts`, usados por el inicio y por el visor del portal/registro):
  - Materiales físicos → estándar salvo la pintura (conserva barniz); vidrio sin transmisión (evita dibujar la escena dos veces por cuadro); un solo lado de dibujo para reducir variantes.
  - Atributos de vértice cuantizados → Float32 al cargar, para no generar una variante por formato.
  - `checkShaderErrors` desactivado (consulta síncrona a la GPU por cada sombreador), compilación asíncrona y precalentamiento escalonado de cada variante en un píxel, una por cuadro; no se dibuja nada hasta terminar.
  - Inicio: sin giro automático permanente (entrada breve de 1.8 s), dibujo solo al interactuar o animar, tope de ~30 fps, sin mapa de sombras (sombra de contacto pintada), resolución máxima 1.25× y reducción automática si el equipo no sostiene ~22 fps. Portal: sombra recalculada solo cuando cambia la escena.
- **Resultado medido** (compilación en frío forzada, ventana visible): retraso máximo **6.9 s → 0.12 s**; el auto aparece ~2.3 s después de iniciar la carga. Despiece, enfoque, rayos X y restablecer: 0 ms de retraso. `npm run check` 78/78.
- **Límites**: el visor del portal/registro se verificó visualmente (Challenger correcto), pero su medición de retraso quedó afectada porque la ventana estaba tapada (Chrome limita los temporizadores a uno por segundo). Con la ventana tapada la preparación avanza lenta, sin bloquear.

## 2026-11-30 · Rediseño del inicio, 3D del registro y asistente con RAG
- **Rediseño del inicio** (con la skill de crítica de diseño): se quitaron «Servicios» (repetía el explorador 3D), «Accesos por perfil» y «Cómo empezar» (dos bloques casi iguales de tres tarjetas por rol, que además hablaban de accesos internos a clientes nuevos). Se agregaron: hero con propuesta de valor y garantías concretas (cotización antes de reparar, avances con fotos, chat), **Cómo funciona** (5 pasos), **La plataforma** (cuadrícula de funciones reales), **Preguntas frecuentes** y un **cierre** con llamada a la acción; los accesos de trabajador y administrador quedan como enlace discreto. Nada de testimonios, cifras ni precios inventados. Archivos: `src/home-sections.tsx`, `src/home.css`, `src/main.tsx`.
- **3D del registro**: el 3D sí se generaba, pero como un auto de juguete de cajas con un color pastel al azar. `src/build-vehicle.ts` se reescribió: carrocería por secciones con perfiles por tipo (sedán, hatchback, coupé, SUV, utilitario, pickup con caja), arcos de rueda, cabina de vidrio con techo y pilares, rines de 5 rayos con disco y caliper, faros con luz diurna, barra trasera, espejos, manijas, escapes y placas; pintura metálica con barniz en grafito. El visor permite elegir el color (se guarda por vehículo en el navegador). Sigue siendo una representación por proporciones, no un escaneo; generar el modelo desde fotos con IA requiere un proveedor de pago y queda como fase F3.
- **Asistente con Gemini**: en producción siempre fallaba porque la API devolvía `{text}` y la interfaz esperaba `{ok, data}`; además `/api/asistente` no exigía sesión (cualquiera podía gastar la clave). Ahora:
  - Exige sesión y limita 10 consultas por minuto y 120 por día por persona (por instancia).
  - **RAG**: base de conocimiento del taller (`lib/assistant-knowledge.mjs`, ~30 fragmentos) recuperada con embeddings `gemini-embedding-001` (768 dimensiones, caché por instancia) combinados con búsqueda léxica; si los embeddings fallan, usa solo la léxica.
  - **Datos en vivo**: vehículos, servicios y avances recientes leídos en el servidor con el token de la persona (RLS de Supabase limita cada rol).
  - Historial corto de la conversación, fotos reducidas a 1280 px y validadas (JPG/PNG/WebP, ≤4 MB), instrucciones que prohíben inventar precios o diagnósticos, y fuentes visibles en cada respuesta.
  - Modelos: `gemini-3.5-flash-lite` y respaldo `gemini-4-hydrogen` (se retiró `gemini-3.8-flash`, que no existe).
- **Pruebas**: 7 nuevas del asistente (base de conocimiento, recuperación léxica y semántica, contexto por rol, validación, límite de uso, 401 sin sesión sin llamar a Gemini). Prueba real con la clave local: respuestas en 0.9–1.6 s, usando el estado y los avances reales del servicio y negándose a dar precios. `npm run check` aprobado.
- **Límites**: `GEMINI_API_KEY` está configurada en Vercel solo para producción, así que en las vistas previas el asistente responde «no disponible». El límite de uso es por instancia.

## 2026-11-30 · Sistema de diseño, nuevo hero y registro con foto (AI Scan)
- **Skills usadas:** sistema de diseño (auditoría y tokens), investigación de usuarios (`docs/INVESTIGACION-USUARIOS.md`), textos UX (hero, botones con verbo, errores con causa y solución) y diagramas (figura «De una foto a tu auto en 3D»). La skill de paquetes de Unity no aplica a una web React y no se usó.
- **Sistema de diseño** (`src/design-system.css`, `docs/SISTEMA-DE-DISENO.md`): la auditoría encontró 21 tamaños de letra, 17 radios y 274 colores escritos a mano. Ahora hay tokens de color, tipografía (Inter y Space Grotesk), espaciado de base 4, radios, elevación y movimiento; un botón único con variantes, tamaños y estados, y campos y tarjetas unificados para toda la app.
- **Hero:** el titular pasa a ser la propuesta de valor («Tu auto en el taller, bajo tu control.»), con CTA «Registrar mi auto», alineado a la izquierda sobre la foto. Nueva sección «Registro con foto» con diagrama SVG del mecanismo.
- **Registro con foto (AI Scan):**
  - `POST /api/vehicle-scan` exige sesión, solo para cliente o administración, y comparte el límite de uso del asistente.
  - Gemini Vision devuelve salida estructurada y validada: marca, modelo, carrocería, color y confianza. La foto no se guarda.
  - `src/vehicle-scan.tsx` rellena marca y modelo, y muestra al instante el 3D con la carrocería y el color detectados.
  - Si la confianza es menor a 60 % o la foto no es de un auto completo, no aplica nada sin confirmación.
  - Al guardar, la carrocería y el color se recuerdan para ese vehículo (marca, modelo y placa) y el visor los usa.
- **Pruebas:**
  - 3 nuevas: normalización sin confiar en la IA, validación de foto y carrocería detectada sobre el catálogo. En total 88/88, con TypeScript y compilación correctos.
  - En vivo con Gemini: un coupé reconocido como Nissan 350Z al 95 % en 1.9 s; la foto de un rin queda rechazada como «no es un vehículo completo».
  - Navegador: flujo completo del componente con la respuesta simulada; inicio en escritorio y en móvil sin desbordes.
- **Límites:**
  - La carrocería y el color se guardan en el navegador del cliente: el mecánico ve la carrocería del catálogo. Para compartirlos hace falta una migración (columnas `body_type` y `color` en `vehicles`), que requiere tu autorización.
  - No se probó el registro con sesión real en producción.

## 2026-11-30 · El inicio vuelve a su diseño anterior
- Por decisión del propietario, el inicio regresa al diseño publicado con el PR #5: hero «TALLER EXPRESS» sobre la foto, tipografía Barlow, botones anteriores y secciones «Cómo funciona», «La plataforma», «Preguntas frecuentes» y cierre. Se conserva la corrección de las tarjetas duplicadas (sin «Servicios», «Accesos por perfil» ni «Cómo empezar»).
- Se retiran del inicio el nuevo hero y la sección «Registro con foto». El registro con foto sigue disponible dentro de Mi taller → Vehículos.
- El sistema de diseño (`src/design-system.css`) ahora aplica solo fuera del inicio: la app marca `body.is-home` antes del primer pintado y las reglas nuevas usan `body:not(.is-home)`. Acceso y portal mantienen tipografía, botones y campos nuevos.
- Verificado en el navegador: el inicio coincide con producción y la página de acceso usa el diseño nuevo. 88/88 pruebas y compilación correctas.

## 2026-11-30 · Modelos 3D reales por marca y modelo (primer modelo: Nissan Versa)
- **Revisión de licencias** de los 16 GLB que descargó el propietario desde Sketchfab, leyendo `asset.extras` de cada archivo:
  - 11 son de Ddiaz Design con CC BY-NC-SA (no comercial): descartados.
  - El Hilux de Belmihoub es Sketchfab Standard (no permite servirlo para descarga): descartado.
  - El Skyline de tangwang920 viene de un usuario que resube modelos ajenos: descartado.
  - Solo el **Nissan Versa de Velrifea (CC BY 4.0)** es utilizable. Nota de procedencia en `public/models/real/CREDITOS.md`.
- **Instalación:** `public/models/real/nissan-versa-v1.glb`, optimizado de 1.7 MB a 324 KB (213 KB por red) sin tocar la geometría; la atribución sigue dentro del archivo.
- **Catálogo** `src/real-models.mjs`: marca, modelos que reconoce (versa, tiida), materiales de pintura y piezas identificadas por posición y color (llantas, rines, cristales, faros, calaveras, limpiaparabrisas). `vehiclePreview` prefiere el modelo real; las vistas de servicio con zonas siguen con el modelo generado.
- **Visor** `src/RealCarStage.tsx`:
  - Pinta el auto del color elegido o del detectado por AI Scan, y lo guarda por vehículo.
  - Al **desarmar**, las ruedas salen hacia fuera, vidrios y limpiaparabrisas suben y las calaveras se separan. Los faros quedan fijos porque comparten material con la parrilla.
  - Panel **Mantenimiento requerido** (`src/maintenance-catalog.mjs`): al tocar una pieza se resalta en el auto y muestra tareas e intervalos de referencia general, sin precios y con el aviso de confirmar en el manual. Si el modelo no detalla la pieza (motor, batería), lo dice.
  - Mismas medidas de rendimiento que el inicio: dibujo bajo demanda, preparación de sombreadores por partes y materiales ligeros.
- **Pruebas:** 3 nuevas (existencia, peso, licencia CC BY y materiales del modelo; detección por marca y modelo; catálogo de mantenimiento). 91/91 en total. En el navegador: color, despiece y resaltado de llantas, sin errores.
- **Límites:**
  - Puertas y cofre vienen unidos a la carrocería en este modelo, así que el despiece es parcial.
  - Es un Versa hatchback; el sedán comparte mecánica.
  - El color se guarda en el navegador.
- **Siguiente:** revisar más modelos que descargue el propietario (Hilux de David_Holiday, Aveo de creativelion y otros CC BY) y agregarlos al catálogo.

## 2026-11-30 · Skills de diseño de Emil Kowalski aplicadas a acceso y portal
- **Instaladas** con el CLI oficial `skills` de Vercel (`npx skills@1.9.1 add emilkowalski/skills -g -a claude-code`): 20 skills en `~/.claude/skills`. El repositorio es MIT, de solo texto, sin scripts.
- **No instalada:** `kaiyihe699-max/codex-skills@generate-lut`. Genera LUTs de color para cámaras Panasonic (no sirve para diseño web), viene de un autor con 1 estrella y trae binarios.
- **Aplicadas** `emil-design-eng` y `mobile-native` solo fuera del inicio, que conserva su diseño:
  - Todos los `:hover` (sistema de diseño, asistente, registro con foto, garaje y agenda) quedan dentro de `@media (hover: hover) and (pointer: fine)`, para que no se queden pegados en pantallas táctiles.
  - Retroalimentación al presionar: `scale(0.97)` en 120 ms con `cubic-bezier(0.23, 1, 0.32, 1)` en botones, rayos, mantenimiento, sugerencias del asistente y muestras de color.
  - Se reemplazaron los `transition: all` (asistente, encabezado, selects) por propiedades concretas.
  - Toque inmediato (`touch-action: manipulation`), sin resaltado gris al tocar, sin seleccionar el texto de los controles y campos de 16 px en pantallas táctiles para que iOS no haga zoom.
  - Entrada escalonada (280 ms, retrasos de 40/75/105/125 ms) de tarjetas del garaje, lista de mantenimiento y datos del registro con foto. Con movimiento reducido queda solo un fundido.
- **Pruebas:** 91/91 y compilación correctas. Verificado en el navegador que el inicio no cambia y que acceso y portal usan las nuevas transiciones. La sensación táctil requiere un teléfono real para confirmarse, como indica la skill.

## 2026-11-30 · Skill frontend-design aplicada a portal y acceso
- **Instalada** `anthropics/skills@frontend-design` (oficial).
- **Ya estaba instalado** el plugin `design@knowledge-work-plugins`; es el que se usó para crítica, sistema de diseño, investigación y textos.
- **No instalada** `sigmastudioz/agent-skills@visualizer`: repositorio de 1 estrella con scripts de Python que la skill ejecutaría con permisos completos, y su propósito (videos y escenas 3D cinematográficas) no aplica.
- **Alcance elegido por el propietario:** portal y acceso; el inicio no cambia.
- **Plan de la skill**, revisado contra sus «defaults» genéricos:
  - Tipografía Barlow Condensed y Barlow, la familia de la marca, con números tabulares. Sustituyen a Space Grotesk e Inter, que se desinstalaron.
  - La placa del auto como elemento memorable: chip color hueso tipo matrícula.
  - Una acción principal según el momento, más acciones discretas.
  - Conteos en una frase en vez de números grandes con etiqueta.
- **Se quitó:**
  - La foto de un Nissan 350Z que el resumen mostraba como «Imagen de referencia» para cualquier auto; ahora solo aparece la foto real del cliente.
  - Las etiquetas en mayúsculas («MI TALLER / CLIENTE», «TALLER EXPRESS», «ACCESO · Cliente»).
  - Las flechas decorativas del menú lateral, del botón de entrar y de «Ver todos los servicios».
  - Los accesos rápidos que repetían el menú (Mis servicios, Mi garaje, Visor 3D).
- **Verificación:** portal con datos de prueba inyectados solo en el navegador de pruebas (no están en el código), en escritorio y móvil sin desbordes. 91/91 pruebas y compilación correctas.

## 2026-11-30 · Capa premium: botones y apartados de cliente, trabajador y administrador
- **Instaladas** `nextlevelbuilder/ui-ux-pro-max-skill@ui-ux-pro-max` (MIT) y `emilkowalski/skills@emil-design-eng` (ya presente). Su generador de sistemas propuso dorado claro y verde neón; se descartaron por no ser de la marca y se tomaron sus reglas UX: objetivos de 44 px, foco visible, estado «cargando» en botones, contraste 4.5:1 y estado con texto además de color.
- **Nuevo `src/premium.css`**, importado al final en `src/main.tsx` y `src/demo.tsx` y limitado a `body:not(.is-home)`; el inicio no cambia (verificado: 0 elementos del inicio cambian de estilo con la capa activa).
  - **Botones rediseñados** con una sola jerarquía en toda la app: principal naranja con brillo superior y sombra de color; secundario grafito con borde fino; terciario de texto subrayado; solo ícono de 44 px. Presión `scale(0.97)` en 120 ms, hover solo con ratón, foco naranja con anillo y `aria-busy="true"` muestra un indicador de carga.
  - **Superficies** de portal y Centro de operación con borde fino, luz superior y sombra profunda.
  - **Menú lateral** traslúcido con la sección activa en naranja y barra indicadora; elementos alineados a la izquierda.
  - **Filas de servicio** (`src/main.tsx`): fecha y folio en una línea sin puntos medios, placa en miniatura y estado con color por etapa (recibida gris, diagnóstico ámbar, reparación naranja, listo verde).
  - **Centro de operación** (`src/demo.tsx`): la función `stageTone` asigna el mismo código de color a las etapas de las órdenes; buscador con el contenedor como campo.
  - Accesos rápidos con la misma forma que los botones (antes eran píldoras).
- **Corregido durante la verificación:** el botón de menú móvil y el de cerrar menú aparecían en escritorio porque la capa forzaba `display`; ahora se excluyen.
- **Pruebas:** 91/91 y compilación correctas. Verificado en el navegador: resumen y solicitudes de administrador, cliente, trabajador, Centro de operación (órdenes, cotizaciones) y móvil a 390 px, con datos de prueba inyectados solo en el navegador.
- **Pendiente:** migración de Supabase para tipo de carrocería y color (requiere autorización); publicar cuando el propietario lo indique.

## 2026-11-30 · Revisión: subida de fotos y restricción de solo autos
- **Pedido del propietario:** conservar la subida de imágenes, la restricción de solo autos y las funciones pedidas antes.
- **Auditoría contra el código previo a estas sesiones (`e6edbca`) y contra `main`:** no se quitó ninguna función de subida ni validación. Siguen activos:
  - Foto del auto en la solicitud de servicio.
  - Foto adjunta en el chat del servicio.
  - Foto de perfil.
  - Registro con foto (AI Scan).
  - En el servidor, el detector `lib/vehicle-photo.mjs` (COCO-SSD) aprueba solo fotos con un auto como sujeto principal, en solicitudes y chat.
- **Prueba real del detector** con imágenes del proyecto convertidas a JPEG: dos fotos de autos y una de un Porsche en taller fueron aprobadas; un primer plano de motor con un mecánico fue rechazado con «Solo se permiten imágenes donde se vea claramente un auto.» (422).
- **Ajuste en `src/vehicle-scan.tsx`:** si la IA indica que la foto no es un auto, ahora se descarta la imagen y no se llena ningún dato. Antes solo mostraba el aviso y dejaba la foto en pantalla. Verificado en el navegador con respuesta simulada: aviso visible, sin foto y sin carrocería.
- **Pruebas:** 91/91 y compilación correctas.

## 2026-11-30 · Carrocería y color en la base (migración preparada) y acceso del equipo en móvil
- **Migración autorizada por el propietario, todavía no aplicada:** el conector de Supabase de esta sesión solo ve los proyectos «Reportes vecinales» y «grandpet»; el de Taller Express es `tzgnunvnwducgzhdckdk`. No se aplicó en otro proyecto.
  - Archivo `supabase/vehicle-look.sql`: columnas opcionales `body_type` (lista cerrada) y `color` (`#rrggbb`) en `vehicles`, con restricciones. Las políticas RLS actuales las cubren.
- **Código compatible antes y después de aplicarla:**
  - `src/validation.mjs`: `vehicleLook` valida la carrocería y el color de AI Scan y descarta valores fuera de la lista.
  - `lib/workshop.mjs`: al registrar un vehículo envía carrocería y color; si la columna no existe (`42703`/`PGRST204`) registra sin ellos. La lectura de registros pide las columnas nuevas y vuelve a la consulta anterior si faltan.
  - `src/main.tsx`: envía los datos al registrar y, al cargar los registros, toma la carrocería y el color de la base para el visor 3D. Así el mecánico y el administrador ven el mismo auto que el cliente.
- **Corregido: en móvil no se podía tocar «Acceso de trabajador» ni «Acceso de administrador».**
  - Causa: el ícono decorativo del bloque final del inicio (`.final-mark`) quedaba encima de los enlaces.
  - Arreglo en `src/home.css`: `pointer-events: none` en el ícono y un área de toque más alta en los enlaces, sin cambio visual.
  - Verificado a 375 px tocando ambos enlaces: abren su pantalla de acceso.
- **Pruebas:** 92/92 (1 nueva: validación de carrocería y color) y compilación correctas.
- **Siguiente:** aplicar `supabase/vehicle-look.sql` en el proyecto de Taller Express (editor SQL de Supabase o conectando esa cuenta).

## 2026-12-01 · Directorio solo con autos que tienen modelo 3D con licencia
- **Pedido del propietario:** quitar del directorio los autos sin modelo 3D, integrar los modelos que descargó y buscar más; que la IA identifique más autos.
- **Directorio (`src/vehicle-catalog.mjs`):** ahora sale de `REAL_MODELS` más el Dodge Challenger R/T: 30 autos, todos con modelo 3D. Los 62 autos anteriores sin archivo 3D ya no aparecen; sus proporciones pasan a `src/vehicle-preview.mjs` (`references`) y siguen sirviendo para el auto aproximado cuando el cliente escribe otro modelo.
- **29 modelos reales (`src/real-models.mjs`, `public/models/real/`):** 12 del propietario (Ddiaz Design, 007 y Belmihoub; el Versa ya existía) y 16 nuevos con licencia comercial (CC BY / CC BY-SA) de copias públicas en GitHub. Todos pesan menos de 2 MB (Meshopt, WebP y simplificación). Pintura y orientación verificadas con capturas de cada modelo. Créditos en `public/models/real/CREDITOS.md`.
  - **Licencias:** 10 son CC BY-NC-SA (no comerciales). El propietario decidió usarlas; quedan marcadas con `commercial: false` y la prueba revisa que la licencia declarada sea la del archivo.
  - `realModelFor` elige el alias más largo (Jetta frente a Jetta Sportline) y acepta «VW».
- **AI Scan (`lib/vehicle-scan.mjs`):** el aviso a Gemini lista los autos con modelo 3D y la respuesta se ajusta al nombre exacto del directorio (`catalog_id`), así un «VW Jetta Sportline 2025» abre su modelo 3D. Los nombres de modelo de Gemini configurados existen (verificado con la lista de modelos de la clave, sin llamadas de generación).
- **Pruebas:** 94/94 (2 nuevas de AI Scan; catálogo y licencias actualizados) y compilación correctas. Componente `RealCarStage` verificado en navegador con Corolla, Civic Type R, Jetta Sportline, Hilux, Lancer Evo III y Model 3.
- **Sin verificar:** el portal con sesión real (requiere cuenta de Supabase) y una llamada real de AI Scan (de pago; no autorizada).
- **Siguiente:** publicar cuando el propietario lo autorice.

## 13 de diciembre de 2026 · Recepción y operación

- La portada y los paneles comparten estilos en `src/express-ui.css`. El registro fotográfico de `src/vehicle-scan.tsx` pide aplicar los datos antes de llenar el formulario. Los visores ExpressStage y RealCarStage permiten ajustar la separación de piezas.
- El cliente analiza una descripción en Mis servicios. El equipo puede repetir la consulta en la ficha. La orientación no se guarda ni se publica como diagnóstico confirmado.
- `lib/workshop.mjs` comprueba sesión, perfil y límite por usuario. `/api/triage` recibe síntomas y modelo. `/api/quote-parts` solo admite administración y envía a Gemini el servicio y hasta 80 nombres de piezas. La respuesta solo puede seleccionar posiciones del catálogo. El servidor local carga las variables del entorno antes de inicializar la API.
- En Operación, las reglas de `src/automation.mjs` y la interfaz de `src/operations-tools.tsx` calculan importes en centavos, sugieren horarios durante 60 días en hora de Ciudad de México y generan informes y listas CSV. El taller revisa cada precio. La cotización nace pendiente, sin compras, reservas de piezas ni cobros automáticos.
- Pruebas de lógica y permisos en `tests/automation.test.mjs` y `tests/triage.test.mjs`. Se usaron datos de ejemplo, sesiones simuladas y respuestas de IA controladas para la revisión de interfaz. Pendiente validar una sesión real con Gemini en el entorno publicado. El catálogo conserva las restricciones de licencia registradas.
