# Sistema de diseño — Taller Express

Fuente: `src/design-system.css` (se carga al final de todas las hojas).

## Auditoría inicial (30/11/2026)
| Categoría | Antes | Ahora |
| --- | --- | --- |
| Tamaños de letra | 21 valores sueltos | 10 pasos (`--fs-xs` … `--fs-hero`) |
| Radios | 17 valores | 4 (`--r-sm` 8, `--r-md` 12, `--r-lg` 20, `--r-xl` 28) + píldora |
| Colores escritos a mano | 274 en `public.css` | Tokens `--c-*`; los alias antiguos (`--orange`, `--muted`…) apuntan a ellos |
| Botones | 3 estilos distintos | 1 componente con variantes, tamaños y estados |

## Tokens
- **Color:** fondo `#0B0D10`, grafito `#24282F`, acento `#FF6B1A`, texto `#F0F2F5` (paleta del plan maestro, `docs/04_UX.md`). Semánticos: éxito `#3CCF8E`, peligro `#FF5D5D`.
- **Tipografía:** Inter Variable para el texto y Space Grotesk Variable para los títulos. Interlineado: 1.05 en títulos y 1.6 en texto.
- **Espaciado:** base de 4 px (`--s-1` … `--s-24`). Las secciones usan `--section-y` y `--gutter`, que se adaptan al ancho.
- **Movimiento:** 120 ms y 220 ms con la curva `--ease`. Se desactiva con `prefers-reduced-motion`.

## Botón
| Variante | Clase | Uso |
| --- | --- | --- |
| Primario | `.primary` | Una acción principal por bloque |
| Secundario | `.outline` | Alternativa a la principal |
| Terciario | `.text-button` | Acciones menores dentro de un texto o una tarjeta |

- **Tamaños:** 48 px por defecto, `.btn-sm` de 40 px y `.btn-lg` de 56 px.
- **Estados:** al pasar el cursor sube 1 px y aclara; al presionar regresa y oscurece; el foco muestra un anillo naranja de 3 px; deshabilitado queda al 45 % sin elevación.
- El texto de cada botón empieza con verbo y dice el resultado: «Registrar mi auto», no «Enviar».

## Campos
Miden 48 px de alto, tienen radio de 12 px y fondo `--c-bg-raised`. El foco usa el borde de acento más el anillo. Las etiquetas van arriba, a 14 px y seminegritas.

## Pendiente
- Migrar a tokens los colores escritos a mano que quedan en `public.css` (el portal hereda los tokens, pero conserva valores propios).
- Retirar Barlow cuando el portal ya no la use.
