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
5. Rama: fijate con `git ls-remote origin 'refs/heads/claude/bloque-*'` cuál es la rama de bloque con el número más alto. Si hay, arrancá desde esa; si no hay, desde `claude/estado-bloques` (o `main` si esa ya se mergeó). Creá la rama `claude/bloque-N` desde ahí.
6. Actualizá `ESTADO.md`: estado del bloque a "En curso", funciones en la tabla y una línea con la fecha en el Registro.
7. Commiteá `ESTADO.md` con el mensaje `Bloque N: <nombre del bloque>` y pusheá: `git push -u origin claude/bloque-N`.
8. Abrí un PR en borrador con la API REST (no GraphQL), un PR por bloque, con el número en el título:
   `gh api repos/Franse0/fast-food/pulls -f title='Bloque N: <nombre del bloque>' -f head='claude/bloque-N' -f base='<rama desde la que arrancaste>' -F draft=true -f body='<resumen de las funciones del bloque>'`
9. Mostrá el resultado corto, en español rioplatense, con el link al PR, y frená. No pases al bloque siguiente. Cuando el usuario lo dé por cerrado, marcalo "Listo", anotá decisiones y respuestas en `ESTADO.md`, y commiteá y pusheá a la misma rama (no abras otro PR).
