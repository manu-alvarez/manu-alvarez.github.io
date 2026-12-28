# Rutas canónicas de aplicaciones

- `https://msbross.me/`: único catálogo general.
- `https://manuelalvarez.dev/`: portfolio independiente.
- `https://manuelalvarez.dev/MSB/`: entrada pública antigua, redirige al catálogo. El servicio local y sus rutas privadas no se modifican.

La publicación de rutas limpias genera un artefacto Pages a partir de las fuentes originales, sin crear nuevos repositorios ni mantener bifurcaciones de código. No se toca el backend, las sesiones privadas de IA ni los datos. No se consideran operativas las funciones que ya estaban pendientes de verificación.

## Primera migración

| Ruta canónica publicada | Fuente |
| --- | --- |
| /uiep/ | MSB/apps/uiep |
| /agent-forge/ | MSB/apps/agent-forge |
| /ai-agent-builder-pro/ | MSB/apps/agent-builder-pro |
| /app-generator/ | MSB/apps/app-generator |
| /msbross-chat/ | MSB/apps/msbross |
| /multi-agent-orchestrator/ | MSB/apps/multi-agent-orch |
| /omnidev-os/ | MSB/apps/omnidev-os |
| /promptforge-studio/ | MSB/apps/prompt-generator |
| /teringo/ | MSB/apps/teringo |
| /intercompiler-3d/ | MSB/apps/intercompiler |
| /cuadrante-horarios/ | MSB/apps/cuadrante-horarios |
| /perfume-ean/ | MSB/apps/perfume-ean |
| /combipro/ | MSB/apps/combipro |
| /logisearch/ | apps/logisearch |
| /suite-soporte/ | apps/suite-soporte |
| /linea-cero/ | apps/linea-cero |
| /radar-l2/ | apps/radar-l2 |

Rutas de acceso privadas (IA personal, OpenBot, OpenWebUI, Edelweiss, Invitaciones, bóveda Frecuencia 107, etc.) se mantienen. No se migra una ruta con información sensible o dependencias no comprobadas. Las 17 rutas se publicaron y verificaron el 28 de diciembre de 2026. Las entradas antiguas redirigen en línea preservando los parámetros y fragmentos; se conservan los recursos para instalaciones previas. El workflow reconstruye al cambiar el portfolio y comprueba diariamente si cambió el repositorio de origen.


## Segunda migración

| Ruta canónica | Fuente | Estado |
| --- | --- | --- |
| /beca-laud/ | MSB/apps/beca-laud | Portada |
| /beca-laud-band/ | MSB/apps/beca-laud-band | Banda |
| /beca-laud-crm/ | MSB/apps/beca-laud-crm | Gestión local en navegador |
| /nikolina/ | MSB/apps/livekit-nikolina | Portada y voz; sesión de voz no certificada |
| /moko-tools/ | MSB/apps/moko-tools | Directorio local |
| /web-restaurante-atenea/ | MSB/apps/web-restaurante-atenea | Web informativa; reserva/voz deshabilitadas hasta validar backend |
| /iaprod-os/ | MSB/apps/iaprod-os | Vista previa sin conexión ni credenciales |

No se mueve la música o vídeo de Beca: el artefacto usa las referencias existentes del mismo dominio. Los archivos de aplicaciones con datos y servicios privados quedan fuera. Cuentos Mágicos conserva su entrada anterior para no alterar su exportación Next.js, la navegación BYOK y la PWA. Las versiones diferentes de TaskFlow, Expositator, Gas Station y Perfume Trading no se fusionan a ciegas: se mantiene el frontend publicado y su fuente correspondiente.
