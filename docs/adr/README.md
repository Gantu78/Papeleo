# Registro de decisiones de arquitectura (ADR)

Cada ADR documenta una decisión importante: su contexto, lo que se decidió, sus
consecuencias y las alternativas descartadas. Son cortos y no se reescriben: si
una decisión cambia, se crea un ADR nuevo que reemplaza al anterior.

## Índice

| #                                                  | Título                                                                  | Estado    |
| -------------------------------------------------- | ----------------------------------------------------------------------- | --------- |
| [0001](0001-app-en-el-dispositivo-pwa-mit.md)      | App 100 % en el dispositivo, PWA, MIT y gratuita                        | Aceptada  |
| [0002](0002-stack-tecnico.md)                      | Stack técnico: TypeScript, Svelte 5, Vite, Web Worker, scanic y pdf-lib | Aceptada  |
| [0003](0003-alcance-v1-dos-flujos.md)              | Alcance de la v1: dos flujos, primero el carné                          | Aceptada  |
| [0004](0004-escala-relativa-al-tamano-real.md)     | La escala es relativa al tamaño real del documento                      | Aceptada  |
| [0005](0005-disposicion-de-caras-y-plantillas.md)  | Disposición de las caras y plantillas como datos                        | Aceptada  |
| [0006](0006-panel-unico-con-modos.md)              | Navegación: un panel único tipo fotocopiadora con modos                 | Aceptada  |
| [0007](0007-almacenamiento-efimero-y-compartir.md) | Almacenamiento efímero; compartir con Web Share y descargar PDF         | Aceptada  |
| [0008](0008-soporte-amplio-gama-baja.md)           | Soporte amplio y rendimiento en celulares de gama baja                  | Aceptada  |
| [0009](0009-estetica-esqueuomorfica.md)            | Estética esqueuomórfica de hardware de oficina antiguo                  | Aceptada  |
| [0010](0010-desarrollo-con-agentes-de-ia.md)       | Desarrollo individual con agentes de IA                                 | Aceptada  |
| [0011](0011-despliegue.md)                         | Despliegue en Cloudflare Pages                                          | Propuesta |
| [0012](0012-estructura-del-repositorio-y-capas.md) | Estructura del repositorio y capas                                      | Aceptada  |

## Cómo añadir un ADR

1. Copia [`0000-plantilla.md`](0000-plantilla.md) con el siguiente número y un
   slug corto en español, en kebab-case: `0013-mi-decision.md`.
2. Llena Contexto, Decisión, Consecuencias y Alternativas consideradas. Sé breve
   (30 a 70 líneas).
3. Usa el estado **Propuesta** mientras se discute y **Aceptada** cuando se
   apruebe.
4. Añade la fila en la tabla de este índice.
5. Abre un PR solo con el ADR (o junto con el cambio que lo motiva, si es
   pequeño).
6. Si reemplaza a otro, cambia el estado del anterior a
   "Reemplazada por [NNNN](...)". No borres ADR antiguos.
