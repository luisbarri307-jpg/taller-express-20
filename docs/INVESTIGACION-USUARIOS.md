# Investigación de usuarios — supuestos y plan

> Son **supuestos de trabajo**: todavía no hay entrevistas ni datos de uso. Guiaron el rediseño y hay que validarlos con el plan de abajo.

## Trabajos por hacer (JTBD)
| Persona | Cuando… | Quiere… | Para… |
| --- | --- | --- | --- |
| Cliente | su auto hace un ruido o toca servicio | explicar el problema sin saber de mecánica | que lo atiendan bien sin sentirse engañado |
| Cliente | deja el auto en el taller | saber en qué va sin llamar | planear su día y confiar en el taller |
| Cliente | recibe una cotización | entender qué se hará y aprobarlo | no pagar trabajos que no autorizó |
| Mecánico | recibe un servicio | ver los datos del auto y lo que reportó el cliente | diagnosticar rápido y documentar avances |
| Administración | coordina el día | ver pendientes y asignar | que nada se quede atorado |

## Supuestos que tomó en cuenta el rediseño
1. **La desconfianza es la barrera principal**, por eso el inicio promete control: cotización antes de reparar, avances con fotos y chat.
2. **El cliente no sabe nombrar la falla**, por eso existen el explorador 3D por sistemas y el asistente que orienta sin diagnosticar.
3. **Escribir marca, modelo y datos cuesta**, por eso existe el registro con foto (AI Scan).
4. **Un inicio que habla de roles internos confunde al cliente**, por eso los accesos del equipo ahora son un enlace discreto.

## Plan para validarlos
- **Entrevistas** con 5–8 clientes recientes del taller, de 45 min, con esta guía:
  1. Calentamiento: su auto y su uso.
  2. La última vez que llevaron el auto al taller: qué les preocupó y cómo supieron del avance.
  3. Experiencias de desconfianza.
  4. Reacción al inicio y al registro con foto.
  5. Cierre.
- **Prueba de usabilidad** con 5 participantes y dos tareas: «registra tu auto con una foto» y «solicita una revisión de frenos». Se mide si la completan, cuánto tardan y dónde dudan.
- **Métricas en producción**, una vez instrumentadas:
  - Porcentaje de registros que usan foto.
  - Porcentaje de análisis aceptados sin editar.
  - Solicitudes por visita al inicio.
  - Uso del asistente.

## Preguntas abiertas
- ¿Qué tan exacta debe ser la marca y el modelo para que el cliente confíe en el registro con foto?
- ¿El cliente quiere ver precios orientativos antes de la cotización? Hoy no se muestran precios inventados.
- ¿Qué canal de aviso prefiere: correo, WhatsApp o notificación?
