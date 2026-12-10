---
name: bloque
description: Trabajar un bloque de la app gastronómica por su número y registrar el avance en ESTADO.md. Usar con /bloque N.
argument-hint: <número de bloque>
---

# /bloque $ARGUMENTS

1. Leé `ESTADO.md` en la carpeta del proyecto: ahí están los bloques, qué dice el diagrama de cada uno, su estado, las preguntas abiertas y las decisiones.
2. Tomá el bloque número $ARGUMENTS. Si no hay número o no existe, mostrá la lista de bloques con su estado y pedí uno.
3. Identificá las funciones que necesita ese bloque: qué tiene que hacer la app para que funcione (pantallas, datos que guarda, acciones de cada usuario, avisos, pagos, permisos). Una línea por función. Marcá las que comparte con otros bloques.
4. Listá las preguntas abiertas que tocan ese bloque y las decisiones ya tomadas que lo afectan.
5. Actualizá `ESTADO.md`: estado del bloque a "En curso", funciones en la tabla y una línea con la fecha en el Registro.
6. Commiteá `ESTADO.md` con el mensaje `Bloque N: <nombre del bloque>` y pusheá a la rama `claude/estado-bloques` de github.com/Franse0/fast-food (`git push -u origin claude/estado-bloques`).
7. Mostrá el resultado corto, en español rioplatense, y frená. No pases al bloque siguiente. Cuando el usuario lo dé por cerrado, marcalo "Listo", anotá las decisiones y respuestas en `ESTADO.md`, y commiteá y pusheá de nuevo.
