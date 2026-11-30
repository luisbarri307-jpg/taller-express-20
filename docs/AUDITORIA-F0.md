# Auditoría F0 — 30 de noviembre de 2026

Auditoría del repositorio frente al plan maestro (`docs/01_PRD.md` a `docs/06_TESTS.md`).
Se hizo leyendo el código, el esquema SQL y la documentación existente, y ejecutando las pruebas.
No se tocó infraestructura real (Supabase, Vercel, correo, IA).

## Estado de Git
- Rama de trabajo: `claude/nervous-murdock-e334d4` (worktree), base `e9587d0` sobre `main`.
- La copia principal tiene un cambio local sin confirmar en `tests/service-progress.test.mjs` (2 líneas). No se tocó.

## Stack actual
| Capa | Tecnología | Nota |
| --- | --- | --- |
| Interfaz | React 19 + Vite 8 + TypeScript 5.9, Three.js 0.183 (sin React Three Fiber) | SPA con rutas por hash (`#mi-taller/…`, `#acceso/…`). |
| Visor 3D | `src/CarStage.tsx` (portal) y nuevo `src/ExpressStage.tsx` (inicio) | GLB con Meshopt, carga diferida, render bajo demanda. |
| API | `server.mjs` (local) y `api/[route].js` (Vercel) → `lib/workshop.mjs` | Node sin framework; valida origen, sesión y rol. |
| Datos | Supabase Postgres + RLS (`supabase/*.sql`, 19 scripts) | No hay D1/R2; el plan los cita solo como referencia. |
| Autenticación | Supabase Auth, cookie HttpOnly firmada, Google opcional | Tres roles: cliente, trabajador, administrador. |
| Archivos | Fotos JPEG en base64 dentro de Postgres (`service_photos`, mensajes) | Una foto por solicitud; no hay almacenamiento de objetos. |
| Colas | `@vercel/queue` para revisión de fotos y avisos por correo | |
| IA | COCO-SSD (TensorFlow.js) en servidor para aceptar/rechazar fotos; Gemini en `lib/gemini-assistant.mjs` | Gemini requiere `GEMINI_API_KEY`. |
| Pruebas | `node --test tests/*.test.mjs`; `npm run check` = pruebas + `tsc` + build | 67 pruebas al inicio de la auditoría. |

## Tablas existentes y su equivalente en el plan
| Plan (03_DATA_API) | Existente | Brecha |
| --- | --- | --- |
| vehicles | `vehicles` (marca, modelo, placa, cliente) | Sin kilometraje, color, VIN, documentos, modelo 3D. |
| service_orders | `service_requests` (servicio, descripción, estado de 4 etapas, trabajador asignado) | Etapas del plan (recepción, cotización, autorización, calidad, entrega…) no existen; sin versión. |
| service_events | `service_activity` (estado/asignación, por trigger) + `service_progress` (avances con zona y nota) | Solo el personal escribe; no hay evidencias por evento ni autor explícito en `service_activity`. |
| service_media | `service_photos` (1 por solicitud) y fotos de mensajes | Sin carga múltiple, hash, etapa, componente, original/derivado ni almacenamiento privado de objetos. |
| service_messages | mensajes con canal y fotos (`message-photos.sql`, `portal-collaboration.sql`) | Cubierto en lo básico. |
| service_approvals / quotes | Cotizaciones dentro del JSON `workshop_operations` (`quote-integrity.sql`), con importe en centavos | Sin versión de cotización ni decisión del cliente desde su portal. |
| appointments, inventory, payments, ledger | Dentro del documento JSON único `workshop_operations` (solo administrador) | Modelo de documento único: no escala a concurrencia por recurso; migrar a tablas en F4. |
| vehicle_scans, vehicle_3d_models, model_hotspots, model_generation_jobs, ai_analysis_results | No existen | Todo F3. |
| quality_checks, warranties, reports, notifications | Avisos por correo con cola; sin control de calidad ni garantías | F2/F4. |
| audit_logs | Revisión del panel + `service_activity` | Parcial. |

## Funciones existentes que se conservan
Inicio público, acceso por perfil, portales de cliente/trabajador/administrador, vehículos, solicitudes con foto, seguimiento por etapas y zonas resaltadas en 3D, chat con fotos, avisos por correo, panel de operación del administrador (agenda, inventario, cotizaciones, caja), asistente del taller y la demo histórica en `/demo.html`.

## Riesgos e incompatibilidades detectados
1. **Evidencias**: guardar imágenes en base64 dentro de Postgres limita tamaño y número. El plan pide carga múltiple privada con hash/etapa/componente: requiere almacenamiento de objetos (Supabase Storage privado sería lo coherente con el stack actual). Necesita autorización antes de crear buckets.
2. **Etapas**: `service_requests.status` admite 4 valores con `check`. Ampliarlo a las etapas del plan exige una migración compatible (añadir valores y mapear los existentes), no un reemplazo.
3. **Avance**: hoy el avance es la etapa; el plan pide avance derivado de tareas (`service_tasks`). Hay que añadir tareas sin romper la etapa actual.
4. **Documento JSON de operaciones**: agenda e inventario viven en un único JSON con revisión optimista. Funciona para un administrador; para trabajadores concurrentes conviene migrar a tablas (F4).
5. **IA**: `docs/SEGURIDAD-Y-AVISOS.md` dice que el chat no envía instrucciones a un modelo, pero desde `c991de2` existe `lib/gemini-assistant.mjs` que llama a Gemini si hay clave. Hay que actualizar ese documento o condicionar la función a un indicador explícito; no se activó en esta tarea.
6. **Visor**: el modelo «Car Concept» tiene piezas independientes (cofre, puertas, ruedas, discos, balatas, motor, ejes), pero no suspensión, transmisión ni climatización detalladas. Esos sistemas se muestran como zonas aproximadas y se rotulan así.
7. **Tipografía/paleta**: el plan propone Inter/Space Grotesk y #FF6B1A; el proyecto usa Barlow/Barlow Condensed y #FF5B22. Se conserva lo existente para no romper la identidad ya publicada.

## Plan incremental (adaptado al stack real)
- **F1a (hecha en esta tarea)**: Inicio Express 3D — visor 360°, hotspots, despiece reversible, rayos X, color, cámara contextual, selección múltiple persistente, alternativa 2D y enlace a la solicitud existente. Sin backend nuevo ni IA de pago.
- **F1b**: evidencias múltiples privadas por solicitud (Storage privado + tabla `service_media` con autor, etapa, hash, MIME real, original/derivado; URL firmadas o proxy). Requiere autorización para crear el bucket y aplicar la migración.
- **F1c**: tareas por orden (`service_tasks`) y avance derivado de tareas; eventos append-only con autor; galería en el detalle del servicio para los tres roles.
- **F1d**: recepción (kilometraje, combustible, accesorios, daños previos) como evento con evidencias.
- **F2–F6**: según `docs/05_ROADMAP.md`, reutilizando los módulos de operación existentes.
