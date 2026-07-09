# Marisai Growth Engine — Fase 1

Servicio separado del backend principal de Marisai. Corre dos agentes:

- **Competitor Agent**: cada día a las 06:00, revisa las páginas de Lovable,
  Bolt.new, Base44, Emergent.sh, Cursor, Replit y v0, y guarda un snapshot.
  Si algo cambia respecto al día anterior, deja constancia en `growthTasks`.
- **SEO+GEO Content Agent**: cada día a las 07:00, genera UNA pieza de
  contenido (artículo, comparativa o FAQ) de la lista de 12 temas iniciales
  en `utils/catalog.js`, usando los snapshots del Competitor Agent como
  única fuente permitida de datos sobre la competencia (para no inventar
  precios o features que no existen).

**Nada se publica solo.** Todo queda en estado `borrador` hasta que tú lo
revisas y apruebas en el panel.

## Cómo revisar y aprobar contenido

1. Entra a `https://TU-SERVICIO.up.railway.app/admin.html`
2. Te pedirá usuario/contraseña (los que pongas en `ADMIN_USER` / `ADMIN_PASSWORD`)
3. Verás los borradores generados. Puedes editar el texto directamente ahí
   antes de aprobar.
4. Al aprobar:
   - Si configuraste `GITHUB_TOKEN`, se abre un **Pull Request** en tu repo
     con el artículo ya maquetado — tú le das "Merge" cuando quieras que
     salga en producción.
   - Si no lo configuraste, queda marcado como "aprobado" y lo subes tú a
     mano donde corresponda; luego pulsa "Marcar como publicado" para
     llevar la cuenta.

## Antes de arrancar esto en producción

1. **Crea la API key de Anthropic** en console.anthropic.com/settings/keys
   con un límite de gasto mensual, y ponla en `ANTHROPIC_API_KEY` **solo en
   Railway** (nunca en un chat ni en el repo).
2. **Decide dónde vive el contenido en tu web actual.** No tengo acceso al
   repo de Marisai, así que no sé si ya existe un sistema de blog/MDX o hay
   que crearlo desde cero. Antes de activar `GITHUB_TOKEN`, dime cómo está
   montado (o dame acceso de lectura) y ajustamos `GITHUB_CONTENT_PATH`, o
   te ayudo a montar la página que renderice estos artículos si no existe
   todavía.
3. Si no quieres aún la parte de GitHub, dejas `GITHUB_TOKEN` vacío: los
   agentes funcionan igual, y simplemente copias el Markdown aprobado a mano.

## Desarrollo local

```bash
cp .env.example .env
# rellena MONGODB_URI, ANTHROPIC_API_KEY, ADMIN_USER, ADMIN_PASSWORD
npm install
npm run dev
```

Probar un agente sin esperar al cron:

```bash
npm run run:competitor-agent   # hazlo primero, así el Content Agent tiene snapshots que citar
npm run run:content-agent
```

## Despliegue en Railway

Nuevo proyecto → Deploy from GitHub repo (puede ser un repo nuevo
`marisai-growth`, o una carpeta más dentro del mismo repo de Marisai con
Root Directory = `marisai-growth` — como prefieras). Variables de entorno:
las de `.env.example`. Railway detecta Node y ejecuta `npm start`.

## Coste esperado

Con el límite por defecto (`CONTENT_AGENT_MAX_CALLS_PER_RUN=3`) y una pieza
al día, el gasto en la API de Claude debería ser de unos pocos dólares al
mes. El coste estimado de cada pieza se guarda en `costUsdEstimate` y se ve
en el panel, para que puedas vigilarlo tú misma sin sorpresas.

## Fase 2 (cuando esta Fase 1 lleve un tiempo funcionando bien)

Analytics Agent (lee Search Console + GA4) y Social Agent (publica en
X/LinkedIn a partir de lo ya aprobado). No están construidos todavía — se
añaden como agentes nuevos en `services/agents/`, sin tocar nada de lo que
ya funciona.
