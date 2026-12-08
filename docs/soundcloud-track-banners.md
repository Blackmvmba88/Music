# Banners de pistas SoundCloud (v0.1)

Este flujo de BlackMamba Music es independiente de `library:soundcloud-artwork`: ese comando anterior escribe **la portada cuadrada**, y no se usa para este trabajo.

## Flujo reproducible

Node 22+; sin dependencias adicionales.

```sh
npm run library:soundcloud-banners -- audit --limit 12 --evidence /ruta/track-art.json
npm run library:soundcloud-banners -- reference --track https://soundcloud.com/iyari-c/una-pista
npm run library:soundcloud-banners -- prepare --track https://soundcloud.com/iyari-c/una-pista --evidence /ruta/track-art.json --out /ruta/fuera-del-repo/banners
```

- `audit`: lee `/me/tracks` mediante OAuth de usuario, recorre todo el catálogo, ordena por fecha de creación, excluye pistas no públicas/programadas y devuelve las últimas versiones. No deduplica por título. La fecha es la de creación, no la fecha de un DSP.
- `reference`: consulta oEmbed oficial sin OAuth para obtener la portada publicada de una pista exacta. Ni la presencia ni la ausencia de la cuadrada demuestra algo sobre el fondo de onda.
- `prepare`: solo admite `missing` respaldado por una observación en el panel de Track Art. Guarda referencia, prompt, SHA-256 y estado. Por defecto no hace llamadas a un generador de pago. Usa `--image panoramica.png --prompt prompt.txt` para incorporar un resultado propio previamente generado y revisado. El PNG es un máster creativo 16:9, no garantía de los requisitos de importación del panel; ajusta formato o recorte según el campo real.
- Generación integrada y **opcional**: `prepare ... --generate --allow-costs` con `OPENAI_API_KEY` local, solo cuando autorices el costo. La portada se envía a OpenAI para describir su contenido visual y después se utiliza como referencia del editor de imágenes. No hay reintentos de llamadas que puedan facturar ni generación automática en lotes. La API privada de SoundCloud requiere `SOUNDCLOUD_ACCESS_TOKEN` de usuario, no el token de la sesión web. Ninguna credencial va a Git.
- `apply` devuelve código 3 y no llama a SoundCloud: el contrato público no ofrece una escritura documentada para **Track Art**. El paso legítimo es el panel de monetización si el campo aparece para esa pista. El manifiesto no cambia a publicado ni monetizado. Confirmar el fondo y la portada cuadrada por separado después de cualquier cambio manual.

`track-art.json` vive fuera del repo. Registra lo que se vio en la pista exacta; si el campo no está disponible, usa `unavailable`, no `missing`:

```json
{
  "https://soundcloud.com/iyari-c/una-pista": {
    "state": "missing",
    "observedAt": "2026-12-08T12:00:00Z",
    "note": "El panel de Track Art de esta pista muestra el campo vacío."
  }
}
```

## Límites y pruebas

`npm run test:soundcloud-banners` ejecuta regresiones locales. No cambia archivos ni permisos de SoundCloud; las únicas escrituras son artefactos locales en el directorio pedido. Conserva cada expediente: no sobrescribe; si quieres iterar, utiliza otro directorio de salida. No subas portadas privadas, tokens ni expedientes al repositorio.

Fuentes: [SoundCloud API](https://developers.soundcloud.com/docs/api/guide), [oEmbed](https://developers.soundcloud.com/docs/oembed), [Track Art y monetización](https://help.soundcloud.com/hc/es/articles/4406233941787-Comienza-a-monetizar-con-SoundCloud-para-Artistas), [OpenAI image edits](https://developers.openai.com/api/reference/resources/images/methods/edit).

