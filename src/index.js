const MANIFEST = {
  id: "ar.pablo.hifi",
  name: "Pablo Hi-Fi",
  version: "1.0.0",
  resources: ["search", "stream"],
  settings: [
    {
      key: "quality",
      type: "select",
      label: "Calidad de audio",
      default: "flac",
      options: [
        { value: "flac", label: "FLAC (si está disponible)" },
        { value: "ogg", label: "OGG" },
        { value: "mp32", label: "MP3 alta calidad" }
      ]
    }
  ]
};

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    const json = (data, status = 200) =>
      Response.json(data, { status });

    if (url.pathname === "/manifest.json") {
      return json(MANIFEST);
    }

    if (url.pathname === "/search") {
      const query = url.searchParams.get("q")?.trim();
      if (!query) return json({ tracks: [] });

      const quality = url.searchParams.get("quality") || "flac";
      const audioformat = ["flac", "ogg", "mp32"].includes(quality)
        ? quality
        : "flac";

      const api = new URL("https://api.jamendo.com/v3.0/tracks/");
      api.searchParams.set("client_id", env.JAMENDO_CLIENT_ID);
      api.searchParams.set("format", "json");
      api.searchParams.set("search", query);
      api.searchParams.set("limit", "20");
      api.searchParams.set("audioformat", audioformat);
      api.searchParams.set("imagesize", "300");
      api.searchParams.set("type", "single albumtrack");

      const response = await fetch(api);
      if (!response.ok) return json({ tracks: [] });

      const data = await response.json();

      return json({
        tracks: (data.results || [])
          .filter(t => t.audio)
          .map(t => ({
            id: String(t.id),
            title: t.name,
            artist: t.artist_name,
            album: t.album_name || "",
            duration: t.duration,
            artworkURL: t.album_image || t.image || "",
            format: audioformat,
            audioQuality: audioformat.toUpperCase()
          }))
      });
    }

    if (url.pathname.startsWith("/stream/")) {
      const id = url.pathname.split("/").pop();
      if (!/^\d+$/.test(id)) return json({ error: "ID inválido" }, 400);

      const quality = url.searchParams.get("quality") || "flac";
      const audioformat = ["flac", "ogg", "mp32"].includes(quality)
        ? quality
        : "flac";

      const api = new URL("https://api.jamendo.com/v3.0/tracks/");
      api.searchParams.set("client_id", env.JAMENDO_CLIENT_ID);
      api.searchParams.set("format", "json");
      api.searchParams.set("id", id);
      api.searchParams.set("audioformat", audioformat);
      api.searchParams.set("limit", "1");

      const response = await fetch(api);
      if (!response.ok) return json({ error: "No disponible" }, 404);

      const data = await response.json();
      const track = data.results?.[0];

      if (!track?.audio) return json({ error: "Audio no disponible" }, 404);

      return json({
        url: track.audio,
        format: audioformat,
        codec: audioformat === "flac" ? "flac" : audioformat,
        container: audioformat,
        manifest: "none",
        encrypted: false
      });
    }

    return json({ error: "No encontrado" }, 404);
  }
};
